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
    return list;
}

interface FinderRow {
    path: string;
    query: Record<string, string>;
    page: number;
    file: string;
}

/** The official names (both languages), substances and their classes: what the first search fetches. */
export function linkFinderRecordings(): CmsRecording[] {
    const manifest = JSON.parse(
        fs.readFileSync(
            path.resolve(__dirname, "..", "recorded", "home-manifest.json"),
            "utf8"
        )
    ) as { finder: FinderRow[] };
    return manifest.finder.map((row) =>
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
