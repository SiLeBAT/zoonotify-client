import { APIRequestContext } from "@playwright/test";
import { assertNotTruncated } from "../release/support/oracle";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { visit } from "./support/visit";

/**
 * @smoke figures: the Typing table's subtype counts against the CMS API, with real data (QA, after
 * deploy). Runs only against a real CMS (E2E_BASE_URL set); the recorded-response runs skip it.
 * The expected values come from the API, never pinned.
 */
test.skip(
    process.env.E2E_BASE_URL === undefined,
    "needs the real CMS (QA after deploy)"
);

const ORGANISM = "Salmonella spp.";
const PAGE_SIZE = 8000;

/** `/api` on the site's origin: the CMS answers there, not below the /new/ base path. */
const apiOrigin = (): string =>
    `${new URL(process.env.E2E_BASE_URL ?? "").origin}/api`;

interface TypingItem {
    samplingYear: number;
    numberOfIsolatesInSubgroup: number;
    typingSubgroup?: { name: string } | null;
}

async function organismRows(
    request: APIRequestContext,
    language: string
): Promise<TypingItem[]> {
    const url =
        `${apiOrigin()}/typing-results?locale=${language}` +
        `&filters[microorganism][name][$eq]=${encodeURIComponent(ORGANISM)}` +
        `&populate[typingSubgroup][fields][0]=name` +
        `&pagination[pageSize]=${PAGE_SIZE}`;
    const response = await request.get(url);
    expect(response.status(), url).toBe(200);
    const json = await response.json();
    assertNotTruncated(json.meta.pagination.total, PAGE_SIZE);
    return json.data;
}

inBothLanguages("explorer typing figures", (language) => {
    test("@smoke the table's counts of the most frequent subtype match the CMS for one year", async ({
        page,
        request,
    }) => {
        const rows = await organismRows(request, language);
        const year = Math.max(...rows.map((r) => r.samplingYear));
        await visit(
            page,
            `explore/typing/table?microorganism=${encodeURIComponent(
                ORGANISM
            )}&yearFrom=${year}&yearTo=${year}`,
            language
        );
        const table = page
            .getByRole("region")
            .filter({ has: page.locator("table") });
        // Subtype columns start at the 4th; the first is the most frequent over the year's
        // combinations with N >= 10.
        const subtype = (
            await table.locator("thead th:nth-child(4)").innerText()
        ).trim();
        const counts = await table
            .locator(`tbody td:nth-child(4)`)
            .allInnerTexts();
        const shown = counts.reduce(
            (sum, text) =>
                sum + Number(text.split("(")[0].replace(/[^\d]/g, "") || 0),
            0
        );
        const expected = rows
            .filter(
                (r) =>
                    r.samplingYear === year &&
                    r.typingSubgroup?.name === subtype
            )
            .reduce((sum, r) => sum + r.numberOfIsolatesInSubgroup, 0);
        expect(expected, `${subtype} ${year} in the CMS`).toBeGreaterThan(0);
        expect(shown, `${subtype} ${year} in the table`).toBe(expected);
    });
});
