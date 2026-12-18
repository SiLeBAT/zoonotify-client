import { MINIMUM_N } from "../../../minimumN";
import { filterRows } from "../../../filtering";
import {
    Combination,
    ExplorerUrlState,
    serializeCombination,
} from "../../../urlState";
import { MultiRow } from "./rows";

const meetsMinimumN = (n: number): boolean => n >= MINIMUM_N;

/** Group codes of an organism's bars, in order: six groups, MRSA ten (it continues past 4x). */
const SIX_GROUPS = [0, 1, 2, 3, 4, 5];
const TEN_GROUPS = [0, 1, 2, 3, 4, 6, 7, 8, 9, 10];

/**
 * The groups every bar of the organism splits into. One scheme per organism, taken from all its
 * rows, so the bars of two years are comparable.
 */
export const groupScheme = (rows: readonly MultiRow[]): number[] =>
    rows.some((r) => r.group > 5) ? TEN_GROUPS : SIX_GROUPS;

/**
 * Susceptible green to >4x dark red; MRSA's 5x to >8x continue into blues (the data steward's
 * palette of the current frontend), indexed by group code. Codes 5 (>4x) and 6 (5x) share
 * `#780f2c` on purpose: the current frontend's `RESISTANCE_GROUP_COLORS` does the same, and the
 * two never appear in one bar (six-group organisms use 5, MRSA uses 6).
 */
export const GROUP_COLORS = [
    "#c1c930",
    "#f8df39",
    "#f7ba3c",
    "#cd5038",
    "#c0003b",
    "#780f2c",
    "#780f2c",
    "#80cdeb",
    "#40a2d0",
    "#0077b6",
    "#004a76",
];

export interface BarGroup {
    code: number;
    count: number;
    /** Share of the combination's tested isolates, 0-1. */
    share: number;
}

export interface Bar {
    /** The combination written as in the URL: identifies the bar. */
    key: string;
    combination: Combination;
    /** `[Species -] Matrix - Sample origin - Sampling stage`, in the slice's language. */
    name: string;
    /** Tested isolates (N). */
    n: number;
    groups: BarGroup[];
}

export interface Bars {
    /** N >= 10: drawn (unless hidden). */
    bars: Bar[];
    /** N < 10: counted, never plotted. */
    belowMinimum: Bar[];
}

/** Years of the rows, newest first. */
export const yearsOf = (rows: readonly MultiRow[]): number[] =>
    Array.from(new Set(rows.map((r) => r.year))).sort((a, b) => b - a);

export const latestYear = (rows: readonly MultiRow[]): number | undefined =>
    yearsOf(rows)[0];

/** Species is part of a combination only for organisms whose rows carry one. */
export const hasSpecies = (rows: readonly MultiRow[]): boolean =>
    rows.some((r) => r.dims.species);

const combinationOf = (row: MultiRow, withSpecies: boolean): Combination => ({
    ...(withSpecies ? { species: row.dims.species?.en ?? "" } : {}),
    superCategorySampleOrigin: row.dims.superCategorySampleOrigin?.en ?? "",
    sampleOrigin: row.dims.sampleOrigin?.en ?? "",
    samplingStage: row.dims.samplingStage?.en ?? "",
    matrixGroup: row.dims.matrixGroup?.en ?? "",
    matrix: row.dims.matrix?.en ?? "",
});

const nameOf = (row: MultiRow, withSpecies: boolean): string =>
    [
        withSpecies ? row.dims.species?.label : undefined,
        row.dims.matrix?.label,
        row.dims.sampleOrigin?.label,
        row.dims.samplingStage?.label,
    ]
        .filter(Boolean)
        .join(" – ");

/**
 * One bar per combination of one year, split into the scheme's groups by their share of the
 * combination's tested isolates. Rows are never pooled across combinations or years.
 */
export function buildBars(
    rows: readonly MultiRow[],
    year: number,
    scheme: readonly number[],
    withSpecies: boolean
): Bars {
    const cells = new Map<string, MultiRow[]>();
    for (const row of rows) {
        if (row.year !== year) continue;
        const key = serializeCombination(combinationOf(row, withSpecies));
        cells.set(key, [...(cells.get(key) ?? []), row]);
    }
    const all = Array.from(cells.entries()).map(([key, cell]): Bar => {
        const n = cell[0].tested;
        return {
            key,
            combination: combinationOf(cell[0], withSpecies),
            name: nameOf(cell[0], withSpecies),
            n,
            groups: scheme.map((code) => {
                const count = cell.find((r) => r.group === code)?.isolates ?? 0;
                return { code, count, share: n > 0 ? count / n : 0 };
            }),
        };
    });
    const byName = (a: Bar, b: Bar): number => a.name.localeCompare(b.name);
    return {
        bars: all.filter((b) => meetsMinimumN(b.n)).sort(byName),
        belowMinimum: all.filter((b) => !meetsMinimumN(b.n)).sort(byName),
    };
}

/**
 * The bars to draw. Everything is drawn unless picked otherwise: a non-empty `combination` list
 * is what to draw, else everything but `hideCombination`.
 */
export function resolveDrawn(
    bars: readonly Bar[],
    state: ExplorerUrlState
): Bar[] {
    if (state.combinations.length > 0) {
        const shown = new Set(state.combinations.map(serializeCombination));
        return bars.filter((b) => shown.has(b.key));
    }
    const hidden = new Set(state.hiddenCombinations.map(serializeCombination));
    return bars.filter((b) => !hidden.has(b.key));
}

/**
 * The state after the visitor drew exactly `drawn` of `all`. Nothing hidden = no picks; else both
 * lists are kept and the URL writer writes the shorter.
 */
export function withDrawn(
    state: ExplorerUrlState,
    all: readonly Bar[],
    drawn: readonly Bar[]
): ExplorerUrlState {
    if (drawn.length === all.length)
        return state.combinations.length === 0 &&
            state.hiddenCombinations.length === 0
            ? state
            : { ...state, combinations: [], hiddenCombinations: [] };
    const keys = new Set(drawn.map((b) => b.key));
    return {
        ...state,
        combinations: drawn.map((b) => b.combination),
        hiddenCombinations: all
            .filter((b) => !keys.has(b.key))
            .map((b) => b.combination),
    };
}

export interface MultiView {
    /** Years with rows under the rail filters, newest first. */
    years: number[];
    /** The year shown: the `year` pick if it has rows, else the latest. */
    year: number | undefined;
    scheme: number[];
    bars: Bars;
    /** The bars to draw (N >= 10 and not hidden). */
    drawn: Bar[];
}

/**
 * What the view shows for a state. The rail's filters narrow the rows; its year range does not
 * (this view has its own year select, the `year` pick).
 */
export function viewOf(
    all: readonly MultiRow[],
    state: ExplorerUrlState
): MultiView {
    const rows = filterRows([...all], {
        ...state,
        yearFrom: undefined,
        yearTo: undefined,
    });
    const years = yearsOf(rows);
    const year =
        state.year !== undefined && years.includes(state.year)
            ? state.year
            : years[0];
    const scheme = groupScheme(all);
    const bars =
        year === undefined
            ? { bars: [], belowMinimum: [] }
            : buildBars(rows, year, scheme, hasSpecies(all));
    return { years, year, scheme, bars, drawn: resolveDrawn(bars.bars, state) };
}
