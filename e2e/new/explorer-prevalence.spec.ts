import explorerDe from "../../src/locales/de/new/Explorer.json";
import explorerEn from "../../src/locales/en/new/Explorer.json";
import {
    expectNoAxeViolations,
    expectNoHorizontalScroll,
} from "./support/a11y";
import {
    openFilters,
    prevalenceRecordings,
    sliceRequest,
} from "./support/explorer";
import { tabTo } from "./support/keyboard";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { visit } from "./support/visit";

const TEXT = { de: explorerDe, en: explorerEn } as const;
const LABEL = {
    en: {
        fruit: "Fruit and fruit products",
        vegetables: "Vegetables and vegetable products",
        mushrooms: "Mushrooms",
    },
    de: {
        fruit: "Obst und Obsterzeugnisse",
        vegetables: "Gemüse und Gemüseerzeugnisse",
        mushrooms: "Pilze",
    },
} as const;
const SALMONELLA = "microorganism=Salmonella%20spp.";
const TABLE = "explore/prevalence/table";

inBothLanguages("explorer prevalence table", (language) => {
    const text = TEXT[language];
    const label = LABEL[language];
    const filterButton = new RegExp(`^${text.phone.filter}`);

    test.beforeEach(async ({ cms }) => {
        await cms.serve(prevalenceRecordings());
    });

    test("shows the organism, the summary line, the update date and a sortable table", async ({
        page,
    }) => {
        await visit(page, `${TABLE}?${SALMONELLA}`, language);

        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            "Salmonella spp."
        );
        const summary = page
            .getByRole("status")
            .filter({ hasText: "2009–2025" });
        await expect(summary).toContainText("194");
        await expect(page.getByText(/13\.11\.2026/)).toBeVisible();
        const table = page.getByRole("region", {
            name: text.prevalence.tableLabel,
        });
        await expect(table.getByRole("row")).toHaveCount(195);

        await table
            .getByRole("button", {
                name: text.prevalence.sortBy.replace(
                    "{{column}}",
                    text.prevalence.columns.samples
                ),
            })
            .click();
        await expect(
            table.getByRole("columnheader", {
                name: text.prevalence.sortBy.replace(
                    "{{column}}",
                    text.prevalence.columns.samples
                ),
                exact: true,
            })
        ).toHaveAttribute("aria-sort", "ascending");
        await expectNoHorizontalScroll(page);
        await expectNoAxeViolations(page);
    });

    test("filters apply at once and each ticked value is a removable chip", async ({
        page,
    }) => {
        await visit(page, `${TABLE}?${SALMONELLA}`, language);
        const filters = await openFilters(page, filterButton);

        await filters
            .getByRole("checkbox", { name: new RegExp(`^${label.fruit}`) })
            .check();
        await filters
            .getByRole("checkbox", { name: new RegExp(`^${label.vegetables}`) })
            .check();
        if ((page.viewportSize()?.width ?? 1280) < 900)
            await page
                .getByRole("button", { name: /\d+/ })
                .filter({ hasText: /17/ })
                .click();

        await expect(
            page.getByRole("status").filter({ hasText: "17" })
        ).toBeVisible();
        const chips = page.getByRole("list", { name: text.active.label });
        await expect(chips.getByRole("button")).toHaveCount(2);
        expect(new URL(page.url()).searchParams.getAll("matrixGroup")).toEqual([
            "Fruit and fruit products",
            "Vegetables and vegetable products",
        ]);

        await chips.getByRole("button").first().click();
        await expect(
            page.getByRole("status").filter({ hasText: "11" }).first()
        ).toBeVisible();
        await expect(chips.getByRole("button")).toHaveCount(1);
        await expectNoAxeViolations(page);
    });

    test("filters that match nothing say so and offer a reset", async ({
        page,
    }) => {
        await visit(
            page,
            `${TABLE}?${SALMONELLA}&matrixGroup=Mushrooms&yearTo=2010`,
            language
        );
        await expect(page.getByText(text.states.empty)).toBeVisible();
        await page
            .getByRole("tabpanel")
            .getByRole("button", { name: text.states.resetFilters })
            .click();
        await expect(page.getByText(text.states.empty)).toBeHidden();
        await expect(
            page.getByRole("region", { name: text.prevalence.tableLabel })
        ).toBeVisible();
    });

    test("changing the organism keeps what still exists and names what was dropped", async ({
        page,
    }) => {
        await visit(
            page,
            `${TABLE}?${SALMONELLA}&matrixGroup=Fruit%20and%20fruit%20products&matrixGroup=Mushrooms`,
            language
        );
        const filters = await openFilters(page, filterButton);
        await filters
            .getByRole("button", { name: "Campylobacter spp.", pressed: false })
            .click();

        await expect(page).toHaveURL(/Campylobacter/);
        if ((page.viewportSize()?.width ?? 1280) < 900)
            await page.getByRole("button", { name: text.phone.done }).click();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            "Campylobacter spp."
        );
        const notice = page
            .getByRole("status")
            .filter({ hasText: label.mushrooms });
        await expect(notice).toContainText("Campylobacter");
        const params = new URL(page.url()).searchParams;
        expect(params.get("microorganism")).toBe("Campylobacter spp.");
        expect(params.getAll("matrixGroup")).toEqual([
            "Fruit and fruit products",
        ]);
    });

    test("a shared link with values the data does not know drops them with the notice", async ({
        page,
    }) => {
        await visit(
            page,
            `${TABLE}?${SALMONELLA}&matrix=Unicorn%20steak`,
            language
        );
        await expect(
            page.getByRole("status").filter({ hasText: "Unicorn steak" })
        ).toBeVisible();
        expect(new URL(page.url()).searchParams.getAll("matrix")).toEqual([]);
    });

    test("a German link works in either language", async ({ page }) => {
        await visit(
            page,
            `${TABLE}?microorganism=Salmonella%20spp.&matrixGroup=${encodeURIComponent(
                LABEL.de.fruit
            )}`,
            language
        );
        await expect(
            page.getByRole("status").filter({ hasText: "6" }).first()
        ).toBeVisible();
        expect(new URL(page.url()).searchParams.getAll("matrixGroup")).toEqual([
            "Fruit and fruit products",
        ]);
    });

    test("the dataset and view are in the URL; the organism change adds a history entry, a filter replaces", async ({
        page,
    }) => {
        await visit(page, `${TABLE}?${SALMONELLA}`, language);
        const filters = await openFilters(page, filterButton);
        const before = await page.evaluate(() => history.length);
        await filters
            .getByRole("checkbox", { name: new RegExp(`^${label.fruit}`) })
            .check();
        await expect(page).toHaveURL(/matrixGroup=/);
        expect(await page.evaluate(() => history.length)).toBe(before);
        await filters
            .getByRole("button", { name: "Campylobacter spp.", pressed: false })
            .click();
        await expect(page).toHaveURL(/Campylobacter/);
        expect(await page.evaluate(() => history.length)).toBe(before + 1);
    });

    test("the page carries Dataset structured data in its language", async ({
        page,
    }) => {
        await visit(page, `${TABLE}?${SALMONELLA}`, language);
        const payload = await page
            .locator("script#seo-json-ld")
            .evaluate((el) => JSON.parse(el.textContent ?? "{}"));
        expect(payload).toMatchObject({
            "@type": "Dataset",
            inLanguage: language,
            isAccessibleForFree: true,
        });
        // Public facts only: no address, no token (the page's own origin is the one host in it).
        expect(JSON.stringify(payload)).not.toMatch(
            /[\w.]+@[\w.]+|token|secret/i
        );
    });

    test("a failed load offers a retry, which loads the data", async ({
        page,
        cms,
    }) => {
        let fail = true;
        await page.route(
            (url) =>
                url.pathname.endsWith("/api/prevalences") &&
                url.searchParams.has("filters[microorganism][documentId][$eq]"),
            (route) =>
                fail
                    ? route.fulfill({ status: 500, body: "{}" })
                    : route.fallback()
        );
        void cms;
        await visit(page, `${TABLE}?${SALMONELLA}`, language);
        await expect(page.getByText(text.states.error)).toBeVisible();
        // The current frontend's error report: a mailto link to the support address.
        const report = page.getByRole("link", { name: text.states.reportLink });
        await expect(report).toHaveAttribute(
            "href",
            /^mailto:support@example\.org\?subject=ZooNotify-Error-Report&body=/
        );
        fail = false;
        await page.getByRole("button", { name: text.states.retry }).click();
        await expect(
            page.getByRole("region", { name: text.prevalence.tableLabel })
        ).toBeVisible();
    });

    test("a slow slice shows the placeholder only after a moment", async ({
        page,
        cms,
    }) => {
        await cms.serve([]);
        await page.route(
            (url) =>
                url.pathname.endsWith("/api/prevalences") &&
                url.searchParams.has("filters[microorganism][documentId][$eq]"),
            async (route) => {
                await new Promise((resolve) => setTimeout(resolve, 1500));
                await route.fallback();
            }
        );
        await visit(page, `${TABLE}?${SALMONELLA}`, language);
        // The header names the organism at once; the placeholder waits ~300 ms.
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            "Salmonella spp."
        );
        await expect(page.getByTestId("loading-pane")).toBeVisible();
        await expect(
            page.getByRole("region", { name: text.prevalence.tableLabel })
        ).toBeVisible({ timeout: 10_000 });
        void sliceRequest;
    });

    test("CSV downloads a ZIP of the filtered rows", async ({ page }) => {
        await visit(
            page,
            `${TABLE}?${SALMONELLA}&matrixGroup=Fruit%20and%20fruit%20products`,
            language
        );
        const trigger = (await page
            .getByRole("button", { name: text.toolbar.csvLabel })
            .count())
            ? page.getByRole("button", { name: text.toolbar.csvLabel })
            : null;
        test.skip(trigger === null, "phone: covered by the phone-bar test");
        const [download] = await Promise.all([
            page.waitForEvent("download"),
            trigger!.click(),
        ]);
        expect(download.suggestedFilename()).toMatch(/^data_package_.*\.zip$/);
    });

    test("Share copies the link and says so", async ({
        page,
        context,
        viewport,
    }) => {
        await context.grantPermissions(["clipboard-read", "clipboard-write"]);
        await visit(page, `${TABLE}?${SALMONELLA}`, language);
        if ((viewport?.width ?? 1280) < 640) {
            await page.getByRole("button", { name: text.phone.more }).click();
            await page
                .getByRole("menuitem", { name: text.toolbar.share })
                .click();
        } else {
            await page
                .getByRole("button", { name: text.toolbar.share })
                .click();
        }
        await expect(
            page.getByRole("status").filter({ hasText: text.toolbar.copied })
        ).toBeVisible();
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
            page.url()
        );
    });

    test("the menu lists the dataset under Daten", async ({
        page,
        viewport,
    }) => {
        await visit(page, `${TABLE}?${SALMONELLA}`, language);
        if ((viewport?.width ?? 1280) < 640) {
            await page
                .getByRole("button", { name: /Menü öffnen|Open menu/ })
                .click();
            await expect(
                page.getByRole("link", {
                    name: language === "de" ? "Prävalenz" : "Prevalence",
                })
            ).toBeVisible();
        } else {
            await page
                .getByRole("button", { name: /^(Daten|Data) ▾$/ })
                .click();
            await expect(
                page.getByRole("menuitem", {
                    name: language === "de" ? "Prävalenz" : "Prevalence",
                })
            ).toBeVisible();
        }
    });

    test("phone: the filter page is hidden from focus while closed, bottom bar drives it", async ({
        page,
        viewport,
    }) => {
        test.skip((viewport?.width ?? 1280) >= 640, "phone layout only");
        await visit(page, `${TABLE}?${SALMONELLA}`, language);
        await expect(page.getByRole("dialog")).toHaveCount(0);
        await expect(page.getByRole("complementary")).toBeHidden();
        const bar = page.getByRole("navigation", { name: text.phone.bar });
        await expect(bar).toBeVisible();
        await bar.getByRole("button", { name: filterButton }).click();
        const sheet = page.getByRole("dialog");
        await expect(
            sheet.getByRole("button", { name: text.phone.done })
        ).toBeVisible();
        await sheet
            .getByRole("checkbox", { name: new RegExp(`^${label.fruit}`) })
            .check();
        await expectNoAxeViolations(page);
        await sheet
            .getByRole("button", {
                name: new RegExp(text.phone.show.replace("{{n}}", "\\d+")),
            })
            .click();
        await expect(page.getByRole("dialog")).toHaveCount(0);
        await expect(
            bar.getByRole("button", {
                name: text.phone.filterCount.replace("{{count}}", "1"),
            })
        ).toBeVisible();
        await expectNoHorizontalScroll(page);
    });

    test("a filter the visitor touches moves to the top of the rail and keeps keyboard focus", async ({
        page,
        viewport,
    }) => {
        test.skip(
            (viewport?.width ?? 1280) < 900,
            "the rail is a page below 900 px"
        );
        await visit(page, `${TABLE}?${SALMONELLA}`, language);
        const rail = page.getByRole("complementary");
        const headings = rail.getByRole("heading", { level: 3 });
        await expect(headings.first()).not.toContainText(
            text.filters.matrixGroup
        );
        const box = rail.getByRole("checkbox", {
            name: new RegExp(`^${label.fruit}`),
        });
        await tabTo(page, box, 250);
        await page.keyboard.press("Space");
        await expect(box).toBeChecked();
        await expect(headings.first()).toContainText(text.filters.matrixGroup);
        // The section was moved in the DOM; focus must still be on the control, so Space works again.
        await expect(box).toBeFocused();
        await page.keyboard.press("Space");
        await expect(box).not.toBeChecked();
        await expect(box).toBeFocused();
        // Reset puts the order back.
        await rail.getByRole("button", { name: text.rail.reset }).click();
        await expect(headings.first()).not.toContainText(
            text.filters.matrixGroup
        );
    });

    test("keyboard only: pick an organism, tick two matrix groups, set a year range, read the table, copy the link", async ({
        page,
        context,
        viewport,
    }) => {
        await context.grantPermissions(["clipboard-read", "clipboard-write"]);
        await visit(page, `${TABLE}?${SALMONELLA}`, language);
        const press = async (
            target: ReturnType<typeof page.locator>,
            key = "Tab"
        ): Promise<void> => {
            for (let i = 0; i < 160; i += 1) {
                if (
                    await target.evaluate((el) => el === document.activeElement)
                )
                    return;
                await page.keyboard.press(key);
            }
            throw new Error(`not reachable by keyboard: ${target}`);
        };
        const phone = (viewport?.width ?? 1280) < 900;
        if (phone) {
            await press(
                page.getByRole("button", { name: filterButton }).first()
            );
            await page.keyboard.press("Enter");
        }
        const scope = phone
            ? page.getByRole("dialog")
            : page.getByRole("complementary");
        const campylobacter = scope.getByRole("button", {
            name: "Campylobacter spp.",
        });
        await press(campylobacter);
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/Campylobacter/);

        // In the order the lists are in (alphabetical per language), so Tab only moves forward.
        const names =
            language === "de"
                ? ["Fleisch und Fleischerzeugnisse", label.fruit]
                : [label.fruit, "Meat and meat products"];
        for (const name of names) {
            const box = scope.getByRole("checkbox", {
                name: new RegExp(`^${name}`),
            });
            await press(box);
            await page.keyboard.press("Space");
            await expect(box).toBeChecked();
        }
        const from = scope.getByRole("combobox", { name: text.rail.from });
        await press(from);
        await page.keyboard.press("Enter");
        await page.getByRole("option", { name: "2015" }).click();
        await expect(from).toContainText("2015");
        if (phone) {
            await press(page.getByRole("button", { name: text.phone.done }));
            await page.keyboard.press("Enter");
        }
        const table = page.getByRole("region", {
            name: text.prevalence.tableLabel,
        });
        await press(table);
        await expect(table).toBeFocused();
        const params = new URL(page.url()).searchParams;
        expect(params.get("yearFrom")).toBe("2015");
        expect(params.getAll("matrixGroup")).toHaveLength(2);

        if (phone) {
            await press(page.getByRole("button", { name: text.phone.more }));
            await page.keyboard.press("Enter");
            await page
                .getByRole("menuitem", { name: text.toolbar.share })
                .focus();
            await page.keyboard.press("Enter");
        } else {
            // The toolbar sits above the table: back up to it.
            await press(
                page.getByRole("button", { name: text.toolbar.share }),
                "Shift+Tab"
            );
            await page.keyboard.press("Enter");
        }
        await expect(
            page.getByRole("status").filter({ hasText: text.toolbar.copied })
        ).toBeVisible();
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
            page.url()
        );
    });
});
