import { APIRequestContext } from "@playwright/test";
import {
    assertNotTruncated,
    normalise,
    PAGE_SIZE,
} from "../release/support/oracle";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { visit } from "./support/visit";

/**
 * @smoke figures: the Resistance Table's numbers against the CMS API, with real data (QA, after
 * deploy). Runs only against a real CMS (E2E_BASE_URL set). Expected values come from the API.
 */
test.skip(
    process.env.E2E_BASE_URL === undefined,
    "needs the real CMS (QA after deploy)"
);

const ORGANISM = "Salmonella spp.";

interface ApiRow {
    samplingYear?: number | null;
    anzahlGetesteterIsolate?: number | null;
    anzahlResistenterIsolate?: number | null;
    matrixGroup?: { name: string } | null;
}

/** `/api` on the site's origin: the CMS answers there, not below the /new/ base path. */
const apiOrigin = (): string =>
    `${new URL(process.env.E2E_BASE_URL ?? "").origin}/api`;

async function organismRows(request: APIRequestContext): Promise<ApiRow[]> {
    const url =
        `${apiOrigin()}/resistances?locale=en&populate=matrixGroup` +
        `&filters[microorganism][name][$eq]=${encodeURIComponent(ORGANISM)}` +
        `&pagination[pageSize]=${PAGE_SIZE.resistances}`;
    const response = await request.get(url);
    expect(response.status(), url).toBe(200);
    const json = await response.json();
    assertNotTruncated(json.meta.pagination.total, PAGE_SIZE.resistances);
    return json.data;
}

inBothLanguages("explorer resistance figures", (language) => {
    test("@smoke the table shows the CMS's figures for a few filter sets", async ({
        page,
        request,
    }) => {
        const rows = await organismRows(request);
        const groups = Array.from(
            new Set(
                rows
                    .map((r) => normalise(r.matrixGroup?.name ?? ""))
                    .filter(Boolean)
            )
        ).sort();
        const years = rows.map((r) => r.samplingYear ?? 0);
        const [minYear, maxYear] = [Math.min(...years), Math.max(...years)];
        const mid = Math.floor((minYear + maxYear) / 2);
        const group = (r: ApiRow): string =>
            normalise(r.matrixGroup?.name ?? "");

        const sets: {
            name: string;
            query: string;
            keep: (r: ApiRow) => boolean;
        }[] = [
            { name: "no filter", query: "", keep: () => true },
            {
                name: "one matrix group",
                query: `&matrixGroup=${encodeURIComponent(groups[0])}`,
                keep: (r) => group(r) === groups[0],
            },
            {
                name: "two matrix groups and a year range",
                query:
                    `&matrixGroup=${encodeURIComponent(groups[0])}` +
                    `&matrixGroup=${encodeURIComponent(groups[1])}` +
                    `&yearFrom=${mid}&yearTo=${maxYear}`,
                keep: (r) =>
                    [groups[0], groups[1]].includes(group(r)) &&
                    (r.samplingYear ?? 0) >= mid &&
                    (r.samplingYear ?? 0) <= maxYear,
            },
        ];

        for (const set of sets) {
            const expected = rows.filter(set.keep);
            await visit(
                page,
                `explore/resistance/table?microorganism=${encodeURIComponent(
                    ORGANISM
                )}${set.query}`,
                language
            );
            const body = page.getByRole("region").locator("tbody tr");
            await expect(body, set.name).toHaveCount(expected.length);

            // Tested isolates (10th column) and resistant isolates (11th): sums agree with the API's.
            const cells = async (column: number): Promise<number> => {
                const texts = await body
                    .locator(`td:nth-child(${column})`)
                    .allInnerTexts();
                return texts.reduce(
                    (sum, text) =>
                        sum + Number(text.replace(/[^\d]/g, "") || 0),
                    0
                );
            };
            const sum = (
                pick: (r: ApiRow) => number | null | undefined
            ): number => expected.reduce((n, r) => n + (pick(r) ?? 0), 0);
            expect(await cells(10), `${set.name}: tested`).toBe(
                sum((r) => r.anzahlGetesteterIsolate)
            );
            expect(await cells(11), `${set.name}: resistant`).toBe(
                sum((r) => r.anzahlResistenterIsolate)
            );
        }
    });
});
