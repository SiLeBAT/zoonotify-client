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
 *       await cms.serve([
 *           recorded("**\/api/prevalences*", "prevalences-salmonella"),
 *       ]);
 *       await visit(page, "prevalence", "de");
 *   });
 *
 * Any request to a `/api/` path that no recording matches is blocked and fails
 * the test, so a spec can never silently talk to a real CMS.
 */
export interface CmsRecording {
    /** Playwright glob (or RegExp) for the full request URL. */
    url: string | RegExp;
    status?: number;
    /** Response body: serialised as JSON. */
    body: unknown;
}

const RECORDED_DIR = path.resolve(__dirname, "..", "recorded");

/** A recording whose body is the JSON file e2e/new/recorded/<name>.json. */
export function recorded(
    url: CmsRecording["url"],
    name: string,
    status = 200
): CmsRecording {
    const file = path.join(RECORDED_DIR, `${name}.json`);
    return { url, status, body: JSON.parse(fs.readFileSync(file, "utf8")) };
}

/** Every CMS API call: the CMS answers below `/api/`, on whatever host. */
const CMS_API = "**/api/**";

export async function serveCms(
    page: Page,
    recordings: CmsRecording[],
    onUnserved: (url: string) => void
): Promise<void> {
    // Registered first, so it runs last: Playwright tries routes newest first.
    await page.route(CMS_API, (route) => {
        onUnserved(route.request().url());
        return route.abort();
    });
    for (const recording of recordings) {
        await page.route(recording.url, (route) =>
            route.fulfill({
                status: recording.status ?? 200,
                contentType: "application/json",
                body: JSON.stringify(recording.body),
            })
        );
    }
}
