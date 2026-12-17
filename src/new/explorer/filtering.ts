import { SliceRow } from "./model";
import {
    Combination,
    CombinationDimension,
    COMBINATION_DIMENSIONS,
    ExplorerUrlState,
    FILTER_KEYS,
    FilterKey,
    serializeCombination,
} from "./urlState";

/** One checklist entry: the English name (the value), its label and how many rows it would show. */
export interface FilterOption {
    en: string;
    label: string;
    count: number;
}

const inYears = (row: SliceRow, state: ExplorerUrlState): boolean =>
    (state.yearFrom === undefined || row.year >= state.yearFrom) &&
    (state.yearTo === undefined || row.year <= state.yearTo);

const matchesFilter = (
    row: SliceRow,
    key: FilterKey,
    state: ExplorerUrlState
): boolean => {
    const wanted = state.filters[key];
    if (wanted.length === 0) return true;
    const ref = row.dims[key];
    return !!ref && wanted.includes(ref.en);
};

/** Rows under the year range and every ticked filter. Nothing ticked in a filter means no restriction. */
export function filterRows<R extends SliceRow>(
    rows: R[],
    state: ExplorerUrlState
): R[] {
    return rows.filter(
        (row) =>
            inYears(row, state) &&
            FILTER_KEYS.every((key) => matchesFilter(row, key, state))
    );
}

const collator = new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: "base",
});

/**
 * The options of one checklist, counted under the year range and all the OTHER filters (so
 * ticking a value never makes its siblings vanish). Ticked values stay listed, with 0 if need be.
 */
export function optionsFor(
    rows: SliceRow[],
    key: FilterKey,
    state: ExplorerUrlState
): FilterOption[] {
    const found = new Map<string, FilterOption>();
    for (const row of rows) {
        if (!inYears(row, state)) continue;
        const ref = row.dims[key];
        if (!ref) continue;
        const option = found.get(ref.en) ?? {
            en: ref.en,
            label: ref.label,
            count: 0,
        };
        found.set(ref.en, option);
        if (FILTER_KEYS.every((k) => k === key || matchesFilter(row, k, state)))
            option.count += 1;
    }
    for (const value of state.filters[key]) {
        if (!found.has(value))
            found.set(value, { en: value, label: value, count: 0 });
    }
    return Array.from(found.values()).sort((a, b) =>
        collator.compare(a.label, b.label)
    );
}

export function yearBounds(
    rows: SliceRow[]
): { min: number; max: number } | null {
    if (rows.length === 0) return null;
    let min = Infinity;
    let max = -Infinity;
    for (const { year } of rows) {
        if (year < min) min = year;
        if (year > max) max = year;
    }
    return { min, max };
}

/** What was removed from the state, for the one-line notice. */
export interface DroppedValue {
    key: FilterKey | "combination" | "hideCombination" | "year";
    value: string;
}

const combinationExists = (
    c: Combination,
    rows: SliceRow[],
    dimensions: readonly CombinationDimension[]
): boolean =>
    rows.some((row) =>
        dimensions.every((d) => {
            const wanted = c[d];
            if (wanted === undefined) return true;
            return (row.dims[d as FilterKey]?.en ?? "") === wanted;
        })
    );

/**
 * Keeps every filter value, pick and year range that still exists in the slice's rows, removes
 * the rest. Returns the SAME state object when nothing had to go.
 */
export function reconcileWithSlice(
    state: ExplorerUrlState,
    rows: SliceRow[],
    combinationDimensions: readonly CombinationDimension[] = COMBINATION_DIMENSIONS
): { state: ExplorerUrlState; dropped: DroppedValue[] } {
    const dropped: DroppedValue[] = [];
    const present = {} as Record<FilterKey, Set<string>>;
    for (const key of FILTER_KEYS) present[key] = new Set();
    for (const row of rows)
        for (const key of FILTER_KEYS) {
            const ref = row.dims[key];
            if (ref) present[key].add(ref.en);
        }

    const filters = { ...state.filters };
    for (const key of FILTER_KEYS) {
        filters[key] = state.filters[key].filter((value) => {
            const ok = present[key].has(value);
            if (!ok) dropped.push({ key, value });
            return ok;
        });
    }
    const picks = (
        key: "combination" | "hideCombination",
        list: Combination[]
    ): Combination[] =>
        list.filter((c) => {
            const ok = combinationExists(c, rows, combinationDimensions);
            if (!ok) dropped.push({ key, value: serializeCombination(c) });
            return ok;
        });
    const combinations = picks("combination", state.combinations);
    const hiddenCombinations = picks(
        "hideCombination",
        state.hiddenCombinations
    );

    let { yearFrom, yearTo } = state;
    const bounds = yearBounds(rows);
    if (
        bounds &&
        ((yearFrom !== undefined && yearFrom > bounds.max) ||
            (yearTo !== undefined && yearTo < bounds.min))
    ) {
        dropped.push({
            key: "year",
            value: `${yearFrom ?? bounds.min}-${yearTo ?? bounds.max}`,
        });
        yearFrom = undefined;
        yearTo = undefined;
    }

    if (dropped.length === 0) return { state, dropped };
    return {
        state: {
            ...state,
            filters,
            combinations,
            hiddenCombinations,
            yearFrom,
            yearTo,
        },
        dropped,
    };
}
