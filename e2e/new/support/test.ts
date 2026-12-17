import { test as base, expect } from "@playwright/test";
import { blockCms, CmsRecording, recorded, serveCms } from "./cms";
import { homeFactRecordings } from "./home";

/** i18n's missing-key report (src/new/i18n/missingKey.ts). */
const MISSING_KEY_MARKER = "zn-missing-key";

export interface Cms {
    /** Answers CMS calls from recordings (see support/cms.ts). */
    serve: (recordings: CmsRecording[]) => Promise<void>;
}

/**
 * `test` for every spec in e2e/new/. Differs from Playwright's in two ways:
 *
 * - it fails the test if the page reported a missing translation key or threw
 *   an uncaught error;
 * - it blocks every CMS call (a `/api/` path) and fails the test if one had no
 *   recording, so CI never reaches a CMS. `/api/configuration` (the footer's
 *   support address) is answered by default; the `cms` fixture adds recordings.
 *   Skipped when E2E_BASE_URL is set (a run against QA, real CMS).
 */
export const test = base.extend<{ cms: Cms; guard: void }>({
    guard: [
        async ({ page }, use) => {
            const problems: string[] = [];
            page.on("console", (message) => {
                if (
                    message.type() === "error" &&
                    message.text().includes(MISSING_KEY_MARKER)
                ) {
                    problems.push(message.text());
                }
            });
            page.on("pageerror", (error) =>
                problems.push(`pageerror: ${error.message}`)
            );
            const unserved: string[] = [];
            if (process.env.E2E_BASE_URL === undefined) {
                await blockCms(page, unserved);
                // The footer of every page asks for the support address; a spec
                // that cares serves its own `/api/configuration` (later wins).
                await serveCms(page, [
                    recorded("/api/configuration", "configuration"),
                    // The explorer's filter "i" texts (both languages).
                    ...(["de", "en"] as const).map((locale) =>
                        recorded(
                            "/api/informations",
                            `informations-${locale}`,
                            200,
                            { locale }
                        )
                    ),
                    // The start page ("") asks for its tile numbers.
                    ...homeFactRecordings(),
                ]);
            }
            await use();
            problems.push(
                ...unserved.map((url) => `CMS call without a recording: ${url}`)
            );
            expect(
                problems,
                "missing translation keys, page errors or unrecorded CMS calls"
            ).toEqual([]);
        },
        { auto: true },
    ],
    cms: async ({ page, guard: _guard }, use) => {
        await use({ serve: (recordings) => serveCms(page, recordings) });
    },
});

export { expect };
