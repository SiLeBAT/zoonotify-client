import fs from "fs";
import path from "path";
import { CmsRecording, recorded } from "./cms";

const COLLECTIONS = ["prevalences", "resistances", "typing-results"];

/**
 * What the home page's dataset tiles read (count, first and last year of each dataset). The
 * newest-year probe of the Link Finder is the same request, so it is answered here too (plus the
 * multi-resistance probe). They only match one-row requests, so the explorer's own recordings
 * are never shadowed; serve these AFTER `prevalenceRecordings()` when both are needed.
 */
export function homeFactRecordings(): CmsRecording[] {
    const one = { "pagination[pageSize]": "1", locale: "en" };
    const list: CmsRecording[] = [];
    for (const collection of COLLECTIONS) {
        list.push(
            recorded(`/api/${collection}`, `home-count-${collection}`, 200, {
                ...one,
                sort: null,
            }),
            recorded(`/api/${collection}`, `home-year-asc-${collection}`, 200, {
                ...one,
                sort: "samplingYear:asc",
            }),
            recorded(
                `/api/${collection}`,
                `home-year-desc-${collection}`,
                200,
                {
                    ...one,
                    sort: "samplingYear:desc",
                }
            )
        );
    }
    list.push(
        recorded(
            "/api/multi-resistances",
            "home-year-desc-multi-resistances",
            200,
            {
                ...one,
                sort: "samplingYear:desc",
            }
        )
    );
    return [...list, ...exampleRecordings()];
}

interface ExampleRow {
    id: string;
    path: string;
    query: Record<string, string>;
}

const manifest = (): { finder: FinderRow[]; examples: ExampleRow[] } =>
    JSON.parse(
        fs.readFileSync(
            path.resolve(__dirname, "..", "recorded", "home-manifest.json"),
            "utf8"
        )
    );

/**
 * The count of each example query of the "Entlang der Lebensmittelkette" band
 * (`recorded/home-example-<id>.json`). A recording names every filter parameter of its request and
 * requires the filters of the others to be absent, so the examples never answer each other.
 */
export function exampleRecordings(): CmsRecording[] {
    return manifest().examples.map((row) => exampleRecording(row.id));
}

/** The recording of one example (`id` as in `src/new/home/exampleQueries.json`). */
export function exampleRecording(id: string): CmsRecording {
    const rows = manifest().examples;
    const row = rows.find((r) => r.id === id);
    if (!row) throw new Error(`No recorded example "${id}"`);
    const keys = new Set(rows.flatMap((r) => Object.keys(r.query)));
    return recorded(
        `/api/${row.path}`,
        `home-example-${row.id}`,
        200,
        Object.fromEntries(
            [...keys].map((key) => [key, row.query[key] ?? null])
        )
    );
}

interface FinderRow {
    path: string;
    query: Record<string, string>;
    page: number;
    file: string;
}

/** The official names (both languages), substances and their classes: what the first search fetches. */
export function linkFinderRecordings(): CmsRecording[] {
    return manifest().finder.map((row) =>
        recorded(`/api/${row.path}`, row.file, 200, {
            ...row.query,
            "pagination[pageSize]": "100",
            "pagination[page]": String(row.page),
        })
    );
}

/** Everything the home page and its search ask the CMS. */
export const homeRecordings = (): CmsRecording[] => [
    ...homeFactRecordings(),
    ...linkFinderRecordings(),
];
