import LZString from "lz-string";
import { serializeCombination } from "./combination";
import {
    Combination,
    DRAW_EVERYTHING_VIEWS,
    ExplorerUrlState,
    FILTER_KEYS,
    VIEW_PICKS,
} from "./model";

/** Above this many characters (path and query) the query is written as one `?z=`. */
export const COMPRESSION_THRESHOLD = 2000;

export interface BuildOptions {
    /** Values that count as "not set": the data's full year range. Equal values are left out. */
    defaults?: { yearFrom?: number; yearTo?: number };
    /** Override the 2,000 character switch (tests; `Infinity` forces readable). */
    threshold?: number;
}

export interface ExplorerUrl {
    /** `/explore/<dataset>/<view>`, relative to the router (no base path). */
    pathname: string;
    /** `""` or `?...`. */
    search: string;
    /** `pathname + search`. */
    href: string;
    compressed: boolean;
}

const enc = encodeURIComponent;

const shorter = (
    shown: Combination[],
    hidden: Combination[]
): "combination" | "hideCombination" => {
    const len = (l: Combination[]): number =>
        l.reduce((n, c) => n + serializeCombination(c).length, 0);
    return len(hidden) < len(shown) ? "hideCombination" : "combination";
};

/** The readable query without `lang`, as `[key, value]` pairs in the stable order. */
const readablePairs = (
    state: ExplorerUrlState,
    options: BuildOptions
): [string, string][] => {
    const pairs: [string, string][] = [];
    const add = (k: string, v: string | number): number =>
        pairs.push([k, String(v)]);

    if (state.organism) add("microorganism", state.organism);
    for (const key of FILTER_KEYS)
        for (const v of state.filters[key]) add(key, v);

    const d = options.defaults ?? {};
    if (state.yearFrom !== undefined && state.yearFrom !== d.yearFrom)
        add("yearFrom", state.yearFrom);
    if (state.yearTo !== undefined && state.yearTo !== d.yearTo)
        add("yearTo", state.yearTo);

    const used = VIEW_PICKS[`${state.dataset}/${state.view}`] ?? [];
    let useShown =
        used.includes("combination") && state.combinations.length > 0;
    let useHidden =
        used.includes("hideCombination") && state.hiddenCombinations.length > 0;
    if (
        useShown &&
        useHidden &&
        DRAW_EVERYTHING_VIEWS.includes(`${state.dataset}/${state.view}`)
    ) {
        if (
            shorter(state.combinations, state.hiddenCombinations) ===
            "combination"
        )
            useHidden = false;
        else useShown = false;
    }
    if (useShown)
        for (const c of state.combinations)
            add("combination", serializeCombination(c));
    if (useHidden)
        for (const c of state.hiddenCombinations)
            add("hideCombination", serializeCombination(c));
    if (used.includes("substance"))
        for (const s of state.substances) add("substance", s);
    if (used.includes("year") && state.year !== undefined)
        add("year", state.year);
    return pairs;
};

const toQuery = (pairs: [string, string][]): string =>
    pairs.map(([k, v]) => `${k}=${enc(v)}`).join("&");

/** State to URL. Throws only for a combination name containing `~`. */
export const buildExplorerUrl = (
    state: ExplorerUrlState,
    options: BuildOptions = {}
): ExplorerUrl => {
    const pathname = `/explore/${state.dataset}/${state.view}`;
    const pairs = readablePairs(state, options);
    const lang = state.lang ? `lang=${state.lang}` : "";
    const join = (...parts: string[]): string =>
        parts.filter(Boolean).join("&");

    let query = join(toQuery(pairs), lang);
    let compressed = false;
    const limit = options.threshold ?? COMPRESSION_THRESHOLD;
    if (
        pathname.length + (query ? 1 : 0) + query.length > limit &&
        pairs.length > 0
    ) {
        query = join(
            `z=${LZString.compressToEncodedURIComponent(toQuery(pairs))}`,
            lang
        );
        compressed = true;
    }
    const search = query ? `?${query}` : "";
    return { pathname, search, href: pathname + search, compressed };
};
