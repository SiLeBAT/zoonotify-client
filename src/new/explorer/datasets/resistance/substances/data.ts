import { Combination, serializeCombination } from "../../../urlState";
import { ResistanceRow } from "../rows";

/** Most combinations a visitor can compare at once (decision 161). */
export const MAX_PICKS = 8;
/** Combinations drawn when the URL names none. */
export const DEFAULT_PICKS = 4;
/** Fewest tested isolates a combination needs to get a bar. */
export const MINIMUM_N = 10;

/** One substance's bar of one combination. */
export interface Bar {
    substance: string;
    rate: number | null;
    ciMin: number | null;
    ciMax: number | null;
    tested: number | null;
    resistant: number | null;
    /** The bar's own N reaches the minimum. */
    plotted: boolean;
}

/** A combination of the food chain with its bars in one year. */
export interface Group {
    /** The `~`-joined English names, the key used in the URL. */
    key: string;
    combination: Combination;
    /** Names in the slice's language, empty dimensions left out. */
    label: string;
    /** The combination's N: its largest tested count over its substances; null when unknown. */
    n: number | null;
    /** N reaches the minimum, so the combination may be picked. */
    plotted: boolean;
    bars: Bar[];
}

const DIMENSIONS = [
    "superCategorySampleOrigin",
    "sampleOrigin",
    "samplingStage",
    "matrixGroup",
    "matrix",
] as const;

const meetsMinimum = (n: number | null): boolean =>
    n !== null && n >= MINIMUM_N;

/** Years that have rows, newest first. */
export const yearsOf = (rows: ResistanceRow[]): number[] =>
    [...new Set(rows.map((r) => r.year))].sort((a, b) => b - a);

/** The URL's year if the data has it, else the latest. */
export const resolveYear = (
    requested: number | undefined,
    years: number[]
): number | undefined =>
    requested !== undefined && years.includes(requested) ? requested : years[0];

/** The combination a row belongs to; `species` is set (maybe empty) only for organisms that have it. */
export function combinationOfRow(
    row: ResistanceRow,
    withSpecies: boolean
): Combination {
    const c: Combination = {
        superCategorySampleOrigin: row.dims.superCategorySampleOrigin?.en ?? "",
        sampleOrigin: row.dims.sampleOrigin?.en ?? "",
        samplingStage: row.dims.samplingStage?.en ?? "",
        matrixGroup: row.dims.matrixGroup?.en ?? "",
        matrix: row.dims.matrix?.en ?? "",
    };
    if (withSpecies) c.species = row.dims.species?.en ?? "";
    return c;
}

export const keyOf = (c: Combination): string => serializeCombination(c);

const labelOfRow = (row: ResistanceRow, withSpecies: boolean): string =>
    [
        ...(withSpecies ? [row.dims.species?.label ?? ""] : []),
        ...DIMENSIONS.map((d) => row.dims[d]?.label ?? ""),
    ]
        .filter((name) => name !== "")
        .join(" · ");

/**
 * The combinations of one year with their bars. Plotted combinations come first, the biggest N
 * first (ties by label, so the order is stable); the ones under the minimum N follow.
 */
export function buildGroups(
    rows: ResistanceRow[],
    year: number,
    withSpecies: boolean
): Group[] {
    const byKey = new Map<string, Group>();
    for (const row of rows) {
        if (row.year !== year) continue;
        const combination = combinationOfRow(row, withSpecies);
        const key = keyOf(combination);
        let group = byKey.get(key);
        if (!group) {
            group = {
                key,
                combination,
                label: labelOfRow(row, withSpecies) || "–",
                n: null,
                plotted: false,
                bars: [],
            };
            byKey.set(key, group);
        }
        group.bars.push({
            substance: row.substance,
            rate: row.rate,
            ciMin: row.ciMin,
            ciMax: row.ciMax,
            tested: row.tested,
            resistant: row.resistant,
            plotted: meetsMinimum(row.tested) && row.rate !== null,
        });
        if (row.tested !== null && (group.n === null || row.tested > group.n))
            group.n = row.tested;
    }
    const groups = [...byKey.values()];
    for (const g of groups) g.plotted = meetsMinimum(g.n);
    return groups.sort(
        (a, b) =>
            Number(b.plotted) - Number(a.plotted) ||
            (b.n ?? -1) - (a.n ?? -1) ||
            a.label.localeCompare(b.label)
    );
}

/**
 * The picks to draw: the URL's combinations that are plotted in this year (capped at 8), or the
 * top 4 by N when none of them is. A combination under the minimum N cannot be picked.
 */
export function resolvePicks(
    requested: Combination[],
    groups: Group[]
): Group[] {
    const plotted = groups.filter((g) => g.plotted);
    const byKey = new Map(plotted.map((g) => [g.key, g]));
    const picked: Group[] = [];
    for (const c of requested) {
        const g = byKey.get(keyOf(c));
        if (g && !picked.includes(g)) picked.push(g);
    }
    return picked.length > 0
        ? picked.slice(0, MAX_PICKS)
        : plotted.slice(0, DEFAULT_PICKS);
}

export type ToggleResult =
    | { kind: "changed"; picks: Group[] }
    | { kind: "cap" }
    | { kind: "last" };

/** Adds or removes `target`; refuses a ninth pick and an empty list (neither can be written in the URL). */
export function togglePick(picks: Group[], target: Group): ToggleResult {
    if (picks.includes(target)) {
        return picks.length === 1
            ? { kind: "last" }
            : { kind: "changed", picks: picks.filter((p) => p !== target) };
    }
    return picks.length >= MAX_PICKS
        ? { kind: "cap" }
        : { kind: "changed", picks: [...picks, target] };
}

/** Pick list entries. Collapsed (phone): the picks first, then the top combinations to make 8 rows. */
export function listedGroups(
    groups: Group[],
    picks: Group[],
    collapsed: boolean
): Group[] {
    if (!collapsed) return groups;
    const out = [...picks];
    for (const g of groups) {
        if (out.length >= MAX_PICKS) break;
        if (!out.includes(g)) out.push(g);
    }
    return out;
}

export interface ChartRow {
    substance: string;
    [key: string]: string | number | number[] | undefined;
}

/**
 * One chart row per substance that has a bar for any pick; `v<i>` is pick i's rate, `e<i>` the
 * distances down and up to its confidence interval (the form recharts' ErrorBar reads).
 */
export function chartRows(picks: Group[]): {
    substances: string[];
    data: ChartRow[];
} {
    const substances = [
        ...new Set(
            picks.flatMap((g) =>
                g.bars.filter((b) => b.plotted).map((b) => b.substance)
            )
        ),
    ].sort((a, b) => a.localeCompare(b));
    const data = substances.map((substance) => {
        const out: ChartRow = { substance };
        picks.forEach((g, i) => {
            const bar = g.bars.find((b) => b.substance === substance);
            if (!bar || !bar.plotted || bar.rate === null) return;
            out[`v${i}`] = bar.rate;
            if (bar.ciMin !== null && bar.ciMax !== null)
                out[`e${i}`] = [
                    Math.max(0, bar.rate - bar.ciMin),
                    Math.max(0, bar.ciMax - bar.rate),
                ];
        });
        return out;
    });
    return { substances, data };
}

/** The rows behind the picked combinations in the shown year (what the CSV holds). */
export function exportRows(
    rows: ResistanceRow[],
    year: number,
    picks: Group[],
    withSpecies: boolean
): ResistanceRow[] {
    const keys = new Set(picks.map((g) => g.key));
    return rows.filter(
        (r) =>
            r.year === year && keys.has(keyOf(combinationOfRow(r, withSpecies)))
    );
}

/** Whether the organism's rows carry a species (Campylobacter, Enterococcus). */
export const hasSpecies = (rows: ResistanceRow[]): boolean =>
    rows.some((r) => r.dims.species);
