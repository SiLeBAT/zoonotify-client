import { ExplorerUrlState } from "./model";

export type HistoryAction = "push" | "replace";

/**
 * ADR 0014: dataset, view and organism changes add a history entry; filter, year, pick and
 * language changes replace it. `previous` null (first state) pushes.
 */
export const historyActionFor = (
    previous: ExplorerUrlState | null,
    next: ExplorerUrlState
): HistoryAction =>
    previous === null ||
    previous.dataset !== next.dataset ||
    previous.view !== next.view ||
    previous.organism !== next.organism
        ? "push"
        : "replace";
