import { Evaluation, Selection } from "./model";
import { FILTER_KEYS, FilterKey, TOKENS } from "./tokens";

const matches = (
    row: Evaluation,
    selection: Selection,
    skip?: FilterKey
): boolean =>
    FILTER_KEYS.every(
        (key) => key === skip || selection[key].includes(row[key])
    );

/** Rows that match every filter (a filter with nothing selected matches no row). */
export const filterEvaluations = (
    rows: readonly Evaluation[],
    selection: Selection
): Evaluation[] => rows.filter((row) => matches(row, selection));

/** For each code of `key`: rows that match all OTHER filters and have that code. */
export function countsFor(
    rows: readonly Evaluation[],
    key: FilterKey,
    selection: Selection
): Record<string, number> {
    const counts: Record<string, number> = Object.fromEntries(
        TOKENS[key].map((code) => [code, 0])
    );
    for (const row of rows)
        if (matches(row, selection, key) && row[key] in counts)
            counts[row[key]] += 1;
    return counts;
}

/** The selected divisions in feed, animals, food, multiple order, empty groups included. */
export function groupByDivision(
    rows: readonly Evaluation[],
    divisions: readonly string[]
): { division: string; items: Evaluation[] }[] {
    return TOKENS.division
        .filter((division) => divisions.includes(division))
        .map((division) => ({
            division,
            items: rows.filter((row) => row.division === division),
        }));
}
