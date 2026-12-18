import { cmsGet, CmsList } from "../explorer/data/cms";
import { FILTER_KEYS, parseExplorerUrl } from "../explorer/urlState";
import { DATASET_COLLECTIONS } from "./counts";
import { splitUrl } from "./examples";

type Request = { path: string; params: [string, string][] };

/** The CMS relation behind a filter (the species relation is called `specie`). */
const RELATION: Record<string, string> = { species: "specie" };

const inList = (
    relation: string,
    values: readonly string[]
): [string, string][] =>
    values.map((value, i) => [`filters[${relation}][name][$in][${i}]`, value]);

/**
 * Count-only query of an example: the rows its filters select (what the explorer's summary line
 * counts), one row asked for and `meta.pagination.total` read. English names, hence `locale=en`.
 */
export function exampleCountRequest(url: string): Request {
    const { pathname, search } = splitUrl(url);
    const { state } = parseExplorerUrl(pathname, search);
    if (!state) throw new Error(`Not an explorer URL: ${url}`);
    const params: [string, string][] = [
        ["locale", "en"],
        ["fields[0]", "samplingYear"],
        ["pagination[pageSize]", "1"],
    ];
    if (state.organism)
        params.push(...inList("microorganism", [state.organism]));
    for (const key of FILTER_KEYS)
        params.push(...inList(RELATION[key] ?? key, state.filters[key]));
    if (state.yearFrom !== undefined)
        params.push(["filters[samplingYear][$gte]", String(state.yearFrom)]);
    if (state.yearTo !== undefined)
        params.push(["filters[samplingYear][$lte]", String(state.yearTo)]);
    return {
        path: DATASET_COLLECTIONS[state.dataset as "prevalence" | "resistance"],
        params,
    };
}

/** Number of data points of an example. Rejects when the query fails or has no total. */
export async function loadExampleCount(url: string): Promise<number> {
    const request = exampleCountRequest(url);
    const answer = await cmsGet<CmsList<object>>(request.path, request.params);
    const total = answer.meta?.pagination?.total;
    if (typeof total !== "number") throw new Error("No total in the answer");
    return total;
}
