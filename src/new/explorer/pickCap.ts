import {
    Combination,
    ExplorerUrlState,
    serializeCombination,
} from "./urlState";

/** Most combinations (or Trend substances) a visitor compares at once (decision 161). */
export const MAX_PICKS = 8;

/** The views that draw picks one by one and so cap them; stacked-bar views take any number. */
const cappedList = (
    state: ExplorerUrlState
): "combinations" | "substances" | undefined => {
    if (state.dataset === "prevalence" && state.view === "chart")
        return "combinations";
    if (state.dataset === "resistance" && state.view === "substances")
        return "combinations";
    if (state.dataset === "resistance" && state.view === "trend")
        return "substances";
    return undefined;
};

/** A pick the cap removed, for the notice. */
export type CappedPick =
    | { key: "combination"; value: string }
    | { key: "substance"; value: string };

/**
 * Keeps the first MAX_PICKS picks of a capped view and reports the rest (a link or typed URL
 * can name more). Same object back when nothing is over the cap.
 */
export function capPicks(state: ExplorerUrlState): {
    state: ExplorerUrlState;
    dropped: CappedPick[];
} {
    const list = cappedList(state);
    if (!list || state[list].length <= MAX_PICKS) return { state, dropped: [] };
    if (list === "substances")
        return {
            state: {
                ...state,
                substances: state.substances.slice(0, MAX_PICKS),
            },
            dropped: state.substances
                .slice(MAX_PICKS)
                .map((value) => ({ key: "substance", value })),
        };
    return {
        state: {
            ...state,
            combinations: state.combinations.slice(0, MAX_PICKS),
        },
        dropped: state.combinations.slice(MAX_PICKS).map((c: Combination) => ({
            key: "combination",
            value: serializeCombination(c),
        })),
    };
}
