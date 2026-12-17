import fs from "fs";
import path from "path";
import { Page } from "@playwright/test";

/**
 * Recorded CMS responses: the hook point for specs that need data.
 *
 * The explorer's CMS calls are answered from JSON files checked in under
 * e2e/new/recorded/, so axe and the phone checks see real charts and tables
 * without a CMS in CI. (The first explorer ticket adds the script that records
 * them from QA, and the files; this is only the way to serve them.)
 *
 *   test("...", async ({ page, cms }) => {
 *       await cms.serve([recorded("/api/prevalences", "prevalences-salmonella")]);
 *       await visit(page, "prevalence", "de");
 *   });
 *
 * Recordings match on the request's PATH, plus optional `query` conditions on
 * single parameters (never a glob on the whole query string: Strapi filter and
 * populate parameters contain "/" and "%2F", which a Playwright URL glob's "*"
 * does not match). A string must equal the path's end; a RegExp is tested on
 * the path. Without `query`, one recording answers every query.
 *
 * Every spec (the `guard` fixture in test.ts) blocks any request to a `/api/`
 * path that no recording answers and fails on it, so a spec can never
 * silently talk to a real CMS. Not when E2E_BASE_URL is set: that is a run
 * against QA with the real CMS (the @smoke specs).
 */
export interface CmsRecording {
    /** String: the request path ends with it. RegExp: tested on the path. */
    path: string | RegExp;
    /**
     * Optional query conditions, all must hold: a string is the parameter's exact value, a
     * RegExp is tested on it, `null` means the parameter must be absent. Needed where one path
     * serves several recordings (`locale=de` vs `en`, an organism filter vs none).
     */
    query?: Record<string, string | RegExp | null>;
    status?: number;
    /** Response body: serialised as JSON. */
    body: unknown;
    /** Extra response headers (the CMS sends `cms-version` and `cms-commit`). */
    headers?: Record<string, string>;
}

const RECORDED_DIR = path.resolve(__dirname, "..", "recorded");

/** A recording whose body is the JSON file e2e/new/recorded/<name>.json. */
export function recorded(
    requestPath: CmsRecording["path"],
    name: string,
    status = 200,
    query?: CmsRecording["query"]
): CmsRecording {
    const file = path.join(RECORDED_DIR, `${name}.json`);
    return {
        path: requestPath,
        query,
        status,
        body: JSON.parse(fs.readFileSync(file, "utf8")),
    };
}

/** Whether a recording answers a request to `url`. */
export function matches(recording: CmsRecording, url: URL): boolean {
    const pathOk =
        typeof recording.path === "string"
            ? url.pathname.endsWith(recording.path)
            : recording.path.test(url.pathname);
    if (!pathOk) return false;
    return Object.entries(recording.query ?? {}).every(([name, wanted]) => {
        const actual = url.searchParams.get(name);
        if (wanted === null) return actual === null;
        if (actual === null) return false;
        return typeof wanted === "string"
            ? actual === wanted
            : wanted.test(actual);
    });
}

/** The CMS answers below `/api/`, on whatever host. */
const isCmsCall = (url: URL): boolean => url.pathname.includes("/api/");

/** Blocks every CMS call (recording each URL in `unserved`) until recordings are added. */
export async function blockCms(page: Page, unserved: string[]): Promise<void> {
    await page.route(isCmsCall, (route) => {
        unserved.push(route.request().url());
        return route.abort();
    });
}

/** Answers matching CMS calls from recordings; later routes win over blockCms. */
export async function serveCms(
    page: Page,
    recordings: CmsRecording[]
): Promise<void> {
    for (const recording of recordings) {
        await page.route(
            (url) => isCmsCall(url) && matches(recording, url),
            (route) =>
                route.fulfill({
                    status: recording.status ?? 200,
                    contentType: "application/json",
                    headers: {
                        // The page may call a CMS on another origin.
                        "access-control-allow-origin": "*",
                        "access-control-expose-headers": "*",
                        ...recording.headers,
                    },
                    body: JSON.stringify(recording.body),
                })
        );
    }
}
