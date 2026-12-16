import { test as base, expect } from "@playwright/test";
import { CmsRecording, serveCms } from "./cms";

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
 * - the `cms` fixture answers the app's CMS calls from recorded responses, and
 *   fails the test if a CMS call had no recording (so CI never reaches a CMS).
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
            await use();
            expect(problems, "missing translation keys or page errors").toEqual(
                []
            );
        },
        { auto: true },
    ],
    cms: async ({ page }, use) => {
        const unserved: string[] = [];
        await use({
            serve: async (recordings) => {
                await serveCms(page, recordings, (url) => unserved.push(url));
            },
        });
        expect(unserved, "CMS calls without a recording").toEqual([]);
    },
});

export { expect };
