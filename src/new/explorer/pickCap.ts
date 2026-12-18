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
    | { key: "combination"; value: string; capped: true }
    | { key: "substance"; value: string; capped: true };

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
                .map((value) => ({ key: "substance", value, capped: true })),
        };
    return {
        state: {
            ...state,
            combinations: state.combinations.slice(0, MAX_PICKS),
        },
        dropped: state.combinations.slice(MAX_PICKS).map((c: Combination) => ({
            key: "combination",
            value: serializeCombination(c),
            capped: true,
        })),
    };
}

/**
 * Pick list entries. Collapsed (phone): the picked rows first, then the first of `all` to make
 * MAX_PICKS rows in all; not collapsed (wide screen, "show all"): every entry. One rule for every
 * view's pick list. A view where everything is drawn by default passes no picks.
 */
export function listedPicks<T>(
    all: readonly T[],
    picks: readonly T[],
    collapsed: boolean
): T[] {
    if (!collapsed) return [...all];
    const out = [...picks];
    for (const item of all) {
        if (out.length >= MAX_PICKS) break;
        if (!out.includes(item)) out.push(item);
    }
    return out;
}

/**
 * The rows the visitor has touched in a list where everything is drawn unless picked otherwise
 * (Multi-resistance, Typing): nothing when all are drawn, else the shorter of the drawn and the
 * hidden rows, the one the URL writes. These are what a collapsed list shows first.
 */
export function touchedRows<T>(all: readonly T[], drawn: readonly T[]): T[] {
    if (drawn.length === all.length) return [];
    const hidden = all.filter((item) => !drawn.includes(item));
    return drawn.length <= hidden.length ? [...drawn] : hidden;
}
