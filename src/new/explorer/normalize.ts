import { DroppedValue, reconcileWithSlice } from "./filtering";
import { SliceRow } from "./model";
import { CappedPick, capPicks } from "./pickCap";
import {
    CombinationDimension,
    ExplorerUrlState,
    resolveAgainstVocabulary,
    Vocabulary,
} from "./urlState";

export type Dropped =
    | DroppedValue
    | { key: "microorganism"; value: string }
    | { key: "substance"; value: string }
    /** Left out because the view takes at most MAX_PICKS picks (the data exists). */
    | CappedPick;

/**
 * Makes a state from a URL fit the data: values are written as English names (a German link
 * works), values that name nothing known are dropped, and so are values the organism's slice has
 * no rows for. `dropped` feeds the one notice. Same object back when nothing changed.
 */
export function normalizeState(
    state: ExplorerUrlState,
    vocabulary: Vocabulary,
    rows: SliceRow[] | null,
    combinationDimensions?: readonly CombinationDimension[]
): { state: ExplorerUrlState; dropped: Dropped[] } {
    const resolved = resolveAgainstVocabulary(state, vocabulary);
    const dropped: Dropped[] = resolved.unresolved.map(
        ({ key, value }) => ({ key, value } as Dropped)
    );
    let next = resolved.state;
    if (rows) {
        const reconciled = reconcileWithSlice(
            next,
            rows,
            combinationDimensions
        );
        next = reconciled.state;
        dropped.push(...reconciled.dropped);
    }
    const capped = capPicks(next);
    next = capped.state;
    dropped.push(...capped.dropped);
    return {
        state: dropped.length === 0 && sameValues(state, next) ? state : next,
        dropped,
    };
}

/** Canonicalising can rewrite a value (German to English) without dropping any. */
function sameValues(a: ExplorerUrlState, b: ExplorerUrlState): boolean {
    return JSON.stringify(a) === JSON.stringify(b);
}
