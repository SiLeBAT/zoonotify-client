import { APIRequestContext } from "@playwright/test";
import {
    assertNotTruncated,
    normalise,
    PAGE_SIZE,
} from "../release/support/oracle";
import { PrevalenceItem } from "../release/support/prevalence-api";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { visit } from "./support/visit";

/**
 * @smoke figures: the table's numbers against the CMS API, with real data (QA, after deploy).
 * Runs only against a real CMS (E2E_BASE_URL set); the recorded-response runs skip it. The
 * expected values come from the API (`release/support/oracle.ts` helpers), never pinned.
 */
test.skip(
    process.env.E2E_BASE_URL === undefined,
    "needs the real CMS (QA after deploy)"
);

const ORGANISM = "Salmonella spp.";

/** `/api` on the site's origin: the CMS answers there, not below the /new/ base path. */
const apiOrigin = (): string =>
    `${new URL(process.env.E2E_BASE_URL ?? "").origin}/api`;

async function organismRows(
    request: APIRequestContext
): Promise<PrevalenceItem[]> {
    const relations = [
        "microorganism",
        "superCategorySampleOrigin",
        "sampleOrigin",
        "samplingStage",
        "matrixGroup",
        "matrix",
    ]
        .map((r) => `populate=${r}`)
        .join("&");
    const url =
        `${apiOrigin()}/prevalences?locale=en&${relations}` +
        `&filters[microorganism][name][$eq]=${encodeURIComponent(ORGANISM)}` +
        `&pagination[pageSize]=${PAGE_SIZE.prevalence}`;
    const response = await request.get(url);
    expect(response.status(), url).toBe(200);
    const json = await response.json();
    assertNotTruncated(json.meta.pagination.total, PAGE_SIZE.prevalence);
    return json.data;
}

interface FilterSet {
    name: string;
    query: string;
    keep: (row: PrevalenceItem, matrixGroups: string[]) => boolean;
}

inBothLanguages("explorer prevalence figures", (language) => {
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

        const sets: FilterSet[] = [
            { name: "no filter", query: "", keep: () => true },
            {
                name: "one matrix group",
                query: `&matrixGroup=${encodeURIComponent(groups[0])}`,
                keep: (r) => normalise(r.matrixGroup?.name ?? "") === groups[0],
            },
            {
                name: "two matrix groups and a year range",
                query:
                    `&matrixGroup=${encodeURIComponent(groups[0])}` +
                    `&matrixGroup=${encodeURIComponent(groups[1])}` +
                    `&yearFrom=${mid}&yearTo=${maxYear}`,
                keep: (r) =>
                    [groups[0], groups[1]].includes(
                        normalise(r.matrixGroup?.name ?? "")
                    ) &&
                    (r.samplingYear ?? 0) >= mid &&
                    (r.samplingYear ?? 0) <= maxYear,
            },
        ];

        for (const set of sets) {
            const expected = rows.filter((r) => set.keep(r, groups));
            await visit(
                page,
                `explore/prevalence/table?microorganism=${encodeURIComponent(
                    ORGANISM
                )}${set.query}`,
                language
            );
            const body = page.getByRole("region").locator("tbody tr");
            await expect(body, set.name).toHaveCount(expected.length);

            // Samples column (8th) and positives (9th): the sums agree with the API's.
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
                pick: (r: PrevalenceItem) => number | null | undefined
            ): number => expected.reduce((n, r) => n + (pick(r) ?? 0), 0);
            expect(await cells(8), `${set.name}: samples`).toBe(
                sum((r) => r.numberOfSamples)
            );
            expect(await cells(9), `${set.name}: positives`).toBe(
                sum((r) => r.numberOfPositive)
            );
        }
    });
});
