import { Combination, serializeCombination } from "../../../urlState";
import { ResistanceRow } from "../rows";

/** Isolates a year needs to be plotted (as the current frontend's Trend Graph). */
export const MIN_ISOLATES = 10;
/** Plotted years a substance needs to be drawn: a trend is at least two points. */
const MIN_TREND_YEARS = 2;
const isPlottable = (tested: number | null): boolean =>
    tested !== null && tested >= MIN_ISOLATES;

/** Most substances a visitor can highlight at once (decision 161). */
export const MAX_HIGHLIGHTS = 8;
/** Substances highlighted when the URL names none. */
export const DEFAULT_HIGHLIGHTS = 3;

/** A combination of the food chain as the Trend's select lists it. */
export interface TrendCombination {
    /** The `~`-joined English names, the key used in the URL. */
    key: string;
    combination: Combination;
    /** Names in the slice's language, empty dimensions left out. */
    label: string;
    /** Tested isolates over all years (per year the largest count of any substance). */
    n: number;
    /** False when fewer than two years reach N >= 10: no trend can be drawn. */
    enabled: boolean;
}

const DIMENSIONS = [
    "species",
    "superCategorySampleOrigin",
    "sampleOrigin",
    "samplingStage",
    "matrixGroup",
    "matrix",
] as const;

/** `withSpecies`: the organism has species rows, so the species is part of the combination. */
export const combinationOfRow = (
    row: ResistanceRow,
    withSpecies: boolean
): Combination => ({
    ...(withSpecies ? { species: row.dims.species?.en ?? "" } : {}),
    superCategorySampleOrigin: row.dims.superCategorySampleOrigin?.en ?? "",
    sampleOrigin: row.dims.sampleOrigin?.en ?? "",
    samplingStage: row.dims.samplingStage?.en ?? "",
    matrixGroup: row.dims.matrixGroup?.en ?? "",
    matrix: row.dims.matrix?.en ?? "",
});

export const keyOf = (row: ResistanceRow, withSpecies: boolean): string =>
    serializeCombination(combinationOfRow(row, withSpecies));

const labelOf = (row: ResistanceRow, withSpecies: boolean): string =>
    DIMENSIONS.filter((d) => withSpecies || d !== "species")
        .map((d) => row.dims[d]?.label ?? "")
        .filter((name) => name !== "")
        .join(" · ") || "–";

/** The rows of one combination (all substances and years). */
export const rowsOfCombination = (
    rows: ResistanceRow[],
    key: string,
    withSpecies: boolean
): ResistanceRow[] => rows.filter((r) => keyOf(r, withSpecies) === key);

/** True when any row carries a species (Campylobacter, Enterococcus). */
export const hasSpecies = (rows: ResistanceRow[]): boolean =>
    rows.some((r) => r.dims.species);

/**
 * Every combination of the rows with its N, largest first (ties by label). A combination is
 * disabled when fewer than two of its years have N >= 10.
 */
export function buildCombinations(
    rows: ResistanceRow[],
    withSpecies: boolean
): TrendCombination[] {
    const byKey = new Map<
        string,
        { row: ResistanceRow; perYear: Map<number, number> }
    >();
    for (const row of rows) {
        const key = keyOf(row, withSpecies);
        let entry = byKey.get(key);
        if (!entry) {
            entry = { row, perYear: new Map() };
            byKey.set(key, entry);
        }
        entry.perYear.set(
            row.year,
            Math.max(entry.perYear.get(row.year) ?? 0, row.tested ?? 0)
        );
    }
    return [...byKey.entries()]
        .map(([key, { row, perYear }]) => {
            const counts = [...perYear.values()];
            return {
                key,
                combination: combinationOfRow(row, withSpecies),
                label: labelOf(row, withSpecies),
                n: counts.reduce((a, b) => a + b, 0),
                enabled: counts.filter((c) => c >= MIN_ISOLATES).length >= 2,
            };
        })
        .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
}

/** The combination to draw: the URL's pick when it exists and is enabled, else the largest enabled. */
export function resolveCombination(
    requested: Combination[],
    list: TrendCombination[]
): TrendCombination | undefined {
    for (const c of requested) {
        const found = list.find(
            (x) => x.enabled && x.key === serializeCombination(c)
        );
        if (found) return found;
    }
    return list.find((x) => x.enabled);
}

export interface TrendPoint {
    year: number;
    rate: number;
    ciMin: number | null;
    ciMax: number | null;
    tested: number;
    resistant: number | null;
}

/** One substance's line. */
export interface SubstanceTrend {
    code: string;
    /** Plotted years only (N >= 10 and a rate), ascending. */
    points: TrendPoint[];
    meanRate: number;
}

/**
 * The lines of one combination: every substance with two or more plotted years, highest mean
 * rate first (ties by code), so the first three are the default highlights.
 */
export function trendsOf(
    rows: ResistanceRow[],
    key: string,
    withSpecies: boolean
): SubstanceTrend[] {
    const own = rows.filter(
        (r) => r.rate !== null && keyOf(r, withSpecies) === key
    );
    const byCode = new Map<string, Map<number, TrendPoint>>();
    for (const r of own) {
        if (!isPlottable(r.tested)) continue;
        const points = byCode.get(r.substance) ?? new Map<number, TrendPoint>();
        const existing = points.get(r.year);
        if (!existing || (r.tested ?? 0) > existing.tested)
            points.set(r.year, {
                year: r.year,
                rate: r.rate as number,
                ciMin: r.ciMin,
                ciMax: r.ciMax,
                tested: r.tested as number,
                resistant: r.resistant,
            });
        byCode.set(r.substance, points);
    }
    return [...byCode.entries()]
        .filter(([, points]) => points.size >= MIN_TREND_YEARS)
        .map(([code, points]) => {
            const list = [...points.values()].sort((a, b) => a.year - b.year);
            return {
                code,
                points: list,
                meanRate: list.reduce((s, p) => s + p.rate, 0) / list.length,
            };
        })
        .sort(
            (a, b) => b.meanRate - a.meanRate || a.code.localeCompare(b.code)
        );
}

/** The highlighted codes: the URL's that are drawn (capped at 8), or the top 3. */
export function resolveHighlights(
    requested: string[],
    trends: SubstanceTrend[]
): string[] {
    const present = new Set(trends.map((t) => t.code));
    const picked = [...new Set(requested)].filter((c) => present.has(c));
    return picked.length > 0
        ? picked.slice(0, MAX_HIGHLIGHTS)
        : trends.slice(0, DEFAULT_HIGHLIGHTS).map((t) => t.code);
}

export type ToggleResult =
    | { kind: "changed"; picks: string[] }
    | { kind: "cap" }
    | { kind: "last" };

/** Adds or removes `code`; refuses a ninth pick and an empty list (neither can be written in the URL). */
export function toggleHighlight(picks: string[], code: string): ToggleResult {
    if (picks.includes(code))
        return picks.length === 1
            ? { kind: "last" }
            : { kind: "changed", picks: picks.filter((p) => p !== code) };
    return picks.length >= MAX_HIGHLIGHTS
        ? { kind: "cap" }
        : { kind: "changed", picks: [...picks, code] };
}

/** Years with a plotted value for at least one line, ascending. */
export const yearsOf = (trends: SubstanceTrend[]): number[] =>
    [...new Set(trends.flatMap((t) => t.points.map((p) => p.year)))].sort(
        (a, b) => a - b
    );

/** One chart row per year; key `s<i>` is the i-th trend's rate (absent: nothing drawn that year). */
export function chartData(trends: SubstanceTrend[]): Record<string, number>[] {
    return yearsOf(trends).map((year) => {
        const out: Record<string, number> = { year };
        trends.forEach((t, i) => {
            const p = t.points.find((q) => q.year === year);
            if (p) out[`s${i}`] = p.rate;
        });
        return out;
    });
}
