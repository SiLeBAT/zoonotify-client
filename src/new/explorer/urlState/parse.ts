import LZString from "lz-string";
import { parseCombination } from "./combination";
import {
    Combination,
    defaultView,
    emptyExplorerState,
    ExplorerUrlState,
    FILTER_KEYS,
    isDataset,
    isViewOf,
    Language,
    UrlProblem,
} from "./model";

export interface ParsedExplorerUrl {
    /** null when the path is not a known explorer dataset/view; see `problems`. */
    state: ExplorerUrlState | null;
    problems: UrlProblem[];
}

const YEAR = /^\d{1,4}$/;

const toLang = (v: string | null): Language | undefined =>
    v === "de" || v === "en" ? v : undefined;

const unique = (values: string[]): string[] =>
    Array.from(new Set(values.map((v) => v.trim()).filter(Boolean)));

/**
 * Parse an explorer URL. `pathname` is router-relative (`/explore/prevalence/chart`, no base
 * path); `search` is `location.search`. Unknown dataset/view give `state: null`.
 */
export const parseExplorerUrl = (
    pathname: string,
    search: string
): ParsedExplorerUrl => {
    const problems: UrlProblem[] = [];
    const segments = pathname.split("/").filter(Boolean);
    if (segments[0] !== "explore" || segments.length > 3) {
        return {
            state: null,
            problems: [{ kind: "not-explorer-path", value: pathname }],
        };
    }
    const [, datasetSegment, viewSegment] = segments;
    if (datasetSegment === undefined) {
        return {
            state: null,
            problems: [{ kind: "not-explorer-path", value: pathname }],
        };
    }
    if (!isDataset(datasetSegment)) {
        return {
            state: null,
            problems: [{ kind: "unknown-dataset", value: datasetSegment }],
        };
    }
    if (viewSegment !== undefined && !isViewOf(datasetSegment, viewSegment)) {
        return {
            state: null,
            problems: [
                {
                    kind: "unknown-view",
                    value: viewSegment,
                    dataset: datasetSegment,
                },
            ],
        };
    }
    const state = emptyExplorerState(
        datasetSegment,
        viewSegment !== undefined && isViewOf(datasetSegment, viewSegment)
            ? viewSegment
            : defaultView(datasetSegment)
    );

    const outer = new URLSearchParams(search);
    state.lang = toLang(outer.get("lang")) ?? toLang(outer.get("locale"));

    let params = outer;
    const z = outer.get("z");
    if (z !== null) {
        const text = LZString.decompressFromEncodedURIComponent(z);
        if (text === null || text === "")
            problems.push({ kind: "unreadable-z" });
        params = new URLSearchParams(text ?? "");
    } else if (outer.has("s")) {
        problems.push({ kind: "legacy-payload" });
    }

    const organism = params.get("microorganism")?.trim();
    if (organism) state.organism = organism;
    for (const key of FILTER_KEYS)
        state.filters[key] = unique(params.getAll(key));

    const year = (key: string): number | undefined => {
        const raw = params.get(key);
        if (raw === null) return undefined;
        if (!YEAR.test(raw.trim())) {
            problems.push({ kind: "invalid-value", key, value: raw });
            return undefined;
        }
        return Number(raw.trim());
    };
    state.yearFrom = year("yearFrom");
    state.yearTo = year("yearTo");
    if (
        state.yearFrom !== undefined &&
        state.yearTo !== undefined &&
        state.yearFrom > state.yearTo
    ) {
        problems.push({
            kind: "inverted-year-range",
            yearFrom: state.yearFrom,
            yearTo: state.yearTo,
        });
        [state.yearFrom, state.yearTo] = [state.yearTo, state.yearFrom];
    }
    state.year = year("year");

    const combos = (key: string): Combination[] => {
        const out: Combination[] = [];
        for (const raw of unique(params.getAll(key))) {
            const c = parseCombination(raw);
            if (c) out.push(c);
            else problems.push({ kind: "invalid-value", key, value: raw });
        }
        return out;
    };
    state.combinations = combos("combination");
    state.hiddenCombinations = combos("hideCombination");
    state.substances = unique(params.getAll("substance"));

    if (state.lang === undefined) delete state.lang;
    if (state.yearFrom === undefined) delete state.yearFrom;
    if (state.yearTo === undefined) delete state.yearTo;
    if (state.year === undefined) delete state.year;
    return { state, problems };
};
