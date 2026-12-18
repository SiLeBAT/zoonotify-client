import { filterRows } from "../../filtering";
import { MINIMUM_N } from "../../minimumN";
import { ExplorerUrlState } from "../../urlState";
import {
    CombinationGroup,
    countFor,
    drawnKeys,
    groupCombinations,
    labelOf,
    rankSubtypes,
    shareOf,
    yearsOf,
} from "./chartData";
import { TypingRow } from "./rows";

export interface ChartModel {
    /** Years with rows under the rail filters, newest first. */
    years: number[];
    year: number;
    /** Every combination of the year. */
    groups: CombinationGroup[];
    /** N >= MINIMUM_N: drawn by default, can be picked. */
    pickable: CombinationGroup[];
    /** N < MINIMUM_N: listed only. */
    belowMinimum: CombinationGroup[];
    /** What the chart draws, in list order. */
    drawn: CombinationGroup[];
    legend: string[];
}

/**
 * What the Chart shows: one sampling year of the rows under the rail filters (the rail's year
 * range is for the Table; here the year select picks). The year is the URL's `year` when the
 * slice has it, else the latest.
 */
export function buildChartModel(
    sliceRows: TypingRow[],
    state: ExplorerUrlState,
    kind: string
): ChartModel | null {
    const rows = filterRows(sliceRows, {
        ...state,
        yearFrom: undefined,
        yearTo: undefined,
    });
    const years = yearsOf(rows);
    if (years.length === 0) return null;
    const year =
        state.year !== undefined && years.includes(state.year)
            ? state.year
            : years[0];
    const groups = groupCombinations(
        rows.filter((r) => r.year === year),
        kind
    );
    const pickable = groups.filter((g) => g.n >= MINIMUM_N);
    const belowMinimum = groups.filter((g) => g.n < MINIMUM_N);
    const keys = drawnKeys(
        pickable,
        state.combinations,
        state.hiddenCombinations
    );
    const drawn = pickable.filter((g) => keys.has(g.key));
    return {
        years,
        year,
        groups,
        pickable,
        belowMinimum,
        drawn,
        legend: rankSubtypes(drawn, kind),
    };
}

export interface TableModel {
    groups: CombinationGroup[];
    legend: string[];
}

/** What the Table shows: every combination of every year under the rail's filters and years. */
export function buildTableModel(rows: TypingRow[], kind: string): TableModel {
    const groups = groupCombinations(rows, kind);
    return { groups, legend: rankSubtypes(groups, kind) };
}

/** One number of the Table or CSV. */
export interface Figure {
    year: number;
    combination: string;
    n: number;
    /** The subtype's name, or OTHER_SUBTYPES. */
    subtype: string;
    isolates: number;
    /** Percent of the combination's isolates. */
    share: number;
}

/** Group x legend entry, in group order. */
export function figures(
    groups: CombinationGroup[],
    legend: string[]
): Figure[] {
    return groups.flatMap((group) =>
        legend.map((subtype) => {
            const isolates = countFor(group, subtype, legend);
            return {
                year: group.year,
                combination: labelOf(group),
                n: group.n,
                subtype,
                isolates,
                share: shareOf(isolates, group),
            };
        })
    );
}
