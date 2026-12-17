import { cmsGet, CmsList } from "../explorer/data/cms";

/** The datasets a tile stands for and the CMS collection that holds their rows. */
export const DATASET_COLLECTIONS = {
    prevalence: "prevalences",
    resistance: "resistances",
    typing: "typing-results",
} as const;

export type TileDataset = keyof typeof DATASET_COLLECTIONS;

export interface DatasetFacts {
    /** Number of rows (data points). */
    count?: number;
    yearFrom?: number;
    yearTo?: number;
}

type Request = { path: string; params: [string, string][] };

/** Rows are counted in one locale only (every row exists once per language). */
const BASE: [string, string][] = [
    ["locale", "en"],
    ["fields[0]", "samplingYear"],
    ["pagination[pageSize]", "1"],
];

/** Count-only query: one row, the answer's `meta.pagination.total` is the number. */
export const countRequest = (collection: string): Request => ({
    path: collection,
    params: [...BASE],
});

/**
 * Sort-only query: the first row of the collection sorted by year. Identical to the Link Finder's
 * "newest year" probe, so one recording serves both.
 */
export const yearRequest = (
    collection: string,
    direction: "asc" | "desc"
): Request => ({
    path: collection,
    params: [...BASE, ["sort", `samplingYear:${direction}`]],
});

const run = (r: Request): Promise<CmsList<{ samplingYear?: number }>> =>
    cmsGet<CmsList<{ samplingYear?: number }>>(r.path, r.params);

async function readTotal(r: Request): Promise<number | undefined> {
    const total = (await run(r)).meta?.pagination?.total;
    return typeof total === "number" && total > 0 ? total : undefined;
}

async function readYear(r: Request): Promise<number | undefined> {
    const year = (await run(r)).data[0]?.samplingYear;
    return Number.isInteger(year) ? year : undefined;
}

/**
 * Count and year range of a dataset, three small requests. Each fails on its own: a failed query
 * only drops the numbers it feeds (the tile still works).
 */
export async function loadDatasetFacts(
    dataset: TileDataset
): Promise<DatasetFacts> {
    const collection = DATASET_COLLECTIONS[dataset];
    const [count, yearFrom, yearTo] = await Promise.all([
        readTotal(countRequest(collection)).catch(() => undefined),
        readYear(yearRequest(collection, "asc")).catch(() => undefined),
        readYear(yearRequest(collection, "desc")).catch(() => undefined),
    ]);
    const facts: DatasetFacts = {};
    if (count !== undefined) facts.count = count;
    if (yearFrom !== undefined && yearTo !== undefined) {
        facts.yearFrom = yearFrom;
        facts.yearTo = yearTo;
    }
    return facts;
}
