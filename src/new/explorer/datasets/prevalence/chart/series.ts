import { Combination, serializeCombination } from "../../../urlState";
import { PrevalenceRow } from "../rows";

/** Most combinations a visitor can compare at once (decision 161). */
export const MAX_PICKS = 8;
/** Combinations drawn when the URL names none (decision 161). */
export const DEFAULT_PICKS = 3;

/** One value of a combination in one year. */
export interface YearPoint {
    year: number;
    percent: number;
    ciMin: number | null;
    ciMax: number | null;
    samples: number | null;
    positives: number | null;
}

/** A combination of the food chain and what was measured for it. */
export interface Series {
    /** The `~`-joined English names, the key used in the URL. */
    key: string;
    combination: Combination;
    /** Names in the slice's language, empty dimensions left out. */
    label: string;
    /** Samples over all years: the order of the pick list and the default picks. */
    totalSamples: number;
    /** By year ascending; years without a value are absent. */
    points: YearPoint[];
}

const DIMENSIONS = [
    "superCategorySampleOrigin",
    "sampleOrigin",
    "samplingStage",
    "matrixGroup",
    "matrix",
] as const;

export const combinationOfRow = (row: PrevalenceRow): Combination => ({
    superCategorySampleOrigin: row.dims.superCategorySampleOrigin?.en ?? "",
    sampleOrigin: row.dims.sampleOrigin?.en ?? "",
    samplingStage: row.dims.samplingStage?.en ?? "",
    matrixGroup: row.dims.matrixGroup?.en ?? "",
    matrix: row.dims.matrix?.en ?? "",
});

/** The key of a combination as written in the URL; species is not part of Prevalence. */
export const keyOf = (c: Combination): string =>
    serializeCombination({
        superCategorySampleOrigin: c.superCategorySampleOrigin,
        sampleOrigin: c.sampleOrigin,
        samplingStage: c.samplingStage,
        matrixGroup: c.matrixGroup,
        matrix: c.matrix,
    });

/** Names of a row's dimensions in the slice's language, joined for a legend entry. */
export const labelOfRow = (row: PrevalenceRow): string =>
    DIMENSIONS.map((d) => row.dims[d]?.label ?? "")
        .filter((name) => name !== "")
        .join(" · ");

/**
 * Groups rows by combination. A row without a percentage has nothing to draw and is left out.
 * If a combination has two rows in one year the one with more samples wins (the data does not
 * normally have that). Ordered by samples, most first; ties by label, so the order is stable.
 */
export function buildSeries(rows: PrevalenceRow[]): Series[] {
    const byKey = new Map<string, Series>();
    for (const row of rows) {
        if (row.percentPositive === null) continue;
        const combination = combinationOfRow(row);
        const key = keyOf(combination);
        let series = byKey.get(key);
        if (!series) {
            series = {
                key,
                combination,
                label: labelOfRow(row) || "–",
                totalSamples: 0,
                points: [],
            };
            byKey.set(key, series);
        }
        const point: YearPoint = {
            year: row.year,
            percent: row.percentPositive,
            ciMin: row.ciMin,
            ciMax: row.ciMax,
            samples: row.samples,
            positives: row.positives,
        };
        const i = series.points.findIndex((p) => p.year === row.year);
        if (i === -1) series.points.push(point);
        else if ((point.samples ?? 0) > (series.points[i].samples ?? 0))
            series.points[i] = point;
    }
    const all = [...byKey.values()];
    for (const s of all) {
        s.points.sort((a, b) => a.year - b.year);
        s.totalSamples = s.points.reduce((sum, p) => sum + (p.samples ?? 0), 0);
    }
    return all.sort(
        (a, b) =>
            b.totalSamples - a.totalSamples || a.label.localeCompare(b.label)
    );
}

/**
 * The picks to draw: the URL's combinations that exist in `series` (capped at 8), or the top 3 by
 * samples when none of them does.
 */
export function resolvePicks(
    requested: Combination[],
    series: Series[]
): Series[] {
    const byKey = new Map(series.map((s) => [s.key, s]));
    const picked: Series[] = [];
    for (const c of requested) {
        const s = byKey.get(keyOf(c));
        if (s && !picked.includes(s)) picked.push(s);
    }
    return picked.length > 0
        ? picked.slice(0, MAX_PICKS)
        : series.slice(0, DEFAULT_PICKS);
}

export type ToggleResult =
    | { kind: "changed"; picks: Series[] }
    | { kind: "cap" }
    | { kind: "last" };

/** Adds or removes `target`; refuses a ninth pick and an empty list (neither can be written in the URL). */
export function togglePick(picks: Series[], target: Series): ToggleResult {
    if (picks.includes(target)) {
        return picks.length === 1
            ? { kind: "last" }
            : { kind: "changed", picks: picks.filter((p) => p !== target) };
    }
    return picks.length >= MAX_PICKS
        ? { kind: "cap" }
        : { kind: "changed", picks: [...picks, target] };
}

/**
 * Pick list entries. On a phone, collapsed: the picked rows first, then the top combinations to
 * make 8 rows in all; `showAll` or a wide screen lists every combination.
 */
export function listedSeries(
    series: Series[],
    picks: Series[],
    collapsed: boolean
): Series[] {
    if (!collapsed) return series;
    const out = [...picks];
    for (const s of series) {
        if (out.length >= MAX_PICKS) break;
        if (!out.includes(s)) out.push(s);
    }
    return out;
}

/** Years that carry a value for at least one pick, ascending. */
export function yearsOf(picks: Series[]): number[] {
    return [...new Set(picks.flatMap((s) => s.points.map((p) => p.year)))].sort(
        (a, b) => a - b
    );
}

/** At most `max` year labels, always the first and last, evenly spread. */
export function yearTicks(years: number[], max: number): number[] {
    if (years.length <= max) return years;
    const step = (years.length - 1) / (max - 1);
    const picked = new Set<number>();
    for (let i = 0; i < max; i++) picked.add(years[Math.round(i * step)]);
    return [...picked];
}

/** One chart row per year; a pick without a value that year has no key (nothing is drawn). */
export function chartData(
    picks: Series[]
): Record<string, number | number[] | undefined>[] {
    return yearsOf(picks).map((year) => {
        const row: Record<string, number | number[] | undefined> = { year };
        picks.forEach((s, i) => {
            const p = s.points.find((q) => q.year === year);
            if (!p) return;
            row[`p${i}`] = p.percent;
            // Distances from the value down and up, the form recharts' ErrorBar reads.
            if (p.ciMin !== null && p.ciMax !== null)
                row[`e${i}`] = [
                    Math.max(0, p.percent - p.ciMin),
                    Math.max(0, p.ciMax - p.percent),
                ];
        });
        return row;
    });
}

/** Colours for up to 8 lines: distinguishable for common colour-vision deficiencies. */
export const SERIES_COLORS = [
    "#0072B2",
    "#D55E00",
    "#007A5A",
    "#B5337A",
    "#7A5C00",
    "#5B3FA6",
    "#4D4D4D",
    "#0B7285",
] as const;
/** Dash patterns, so lines differ without colour too. */
export const SERIES_DASHES = [
    undefined,
    "6 3",
    "2 3",
    "9 3 2 3",
    undefined,
    "6 3",
    "2 3",
    "9 3 2 3",
] as const;

/** `salmonella-spp` for a file name. */
export const slugOf = (name: string): string =>
    name
        .normalize("NFKD")
        .replace(/[^\w\s.-]/g, "")
        .trim()
        .replace(/[\s.]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
        .toLowerCase() || "chart";

/** The accessible name of the chart: organism, years and the combinations. */
export const chartSummary = (
    organism: string,
    years: number[],
    picks: Series[]
): { organism: string; from: number; to: number; names: string } => ({
    organism,
    from: years[0],
    to: years[years.length - 1],
    names: picks.map((p) => p.label).join("; "),
});
