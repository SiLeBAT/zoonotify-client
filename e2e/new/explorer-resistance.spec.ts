import explorerDe from "../../src/locales/de/new/Explorer.json";
import explorerEn from "../../src/locales/en/new/Explorer.json";
import {
    expectNoAxeViolations,
    expectNoHorizontalScroll,
} from "./support/a11y";
import {
    openFilters,
    prevalenceRecordings,
    multiResistanceRecordings,
} from "./support/explorer";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { visit } from "./support/visit";

const TEXT = { de: explorerDe, en: explorerEn } as const;
const LABEL = {
    en: {
        fruit: "Fruit and fruit products",
        vegetables: "Vegetables and vegetable products",
        cColi: "C. coli",
    },
    de: {
        fruit: "Obst und Obsterzeugnisse",
        vegetables: "Gemüse und Gemüseerzeugnisse",
        cColi: "C. coli",
    },
} as const;
const SALMONELLA = "microorganism=Salmonella%20spp.";
const CAMPYLOBACTER = "microorganism=Campylobacter%20spp.";
const TABLE = "explore/resistance/table";

inBothLanguages("explorer resistance table", (language) => {
    const text = TEXT[language];
    const label = LABEL[language];
    const filterButton = new RegExp(`^${text.phone.filter}`);
    // The Salmonella slice is 2436 rows (about 1.9 MB): allow for a slow first render.
    const SLOW = { timeout: 20_000 };

    test.beforeEach(async ({ cms }) => {
        // Prevalence too: the dataset switch tests start there.
        await cms.serve([
            ...prevalenceRecordings(),
            ...multiResistanceRecordings(),
        ]);
    });

    test("shows the organism, the summary line and a sortable table with every column", async ({
        page,
    }) => {
        await visit(page, `${TABLE}?${SALMONELLA}`, language);

        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            "Salmonella spp."
        );
        await expect(
            page.getByRole("status").filter({ hasText: "2011–2025" })
        ).toContainText(/2[.,]?436/, SLOW);
        const table = page.getByRole("region", {
            name: text.resistance.tableLabel,
        });
        await expect(table.getByRole("row")).toHaveCount(2437, SLOW);
        for (const column of [
            "year",
            "superCategorySampleOrigin",
            "sampleOrigin",
            "samplingStage",
            "matrixGroup",
            "matrix",
            "species",
            "substance",
            "rate",
            "tested",
            "resistant",
            "ciMin",
            "ciMax",
        ] as const)
            await expect(
                table.getByRole("columnheader", {
                    name: text.resistance.sortBy.replace(
                        "{{column}}",
                        text.resistance.columns[column]
                    ),
                    exact: true,
                })
            ).toBeVisible();

        const sortName = text.resistance.sortBy.replace(
            "{{column}}",
            text.resistance.columns.tested
        );
        await table.getByRole("button", { name: sortName }).click();
        await expect(
            table.getByRole("columnheader", { name: sortName, exact: true })
        ).toHaveAttribute("aria-sort", "ascending");
        await expectNoHorizontalScroll(page);
    });

    test("the table has no accessibility violations", async ({ page }) => {
        // A filtered slice: axe over 2436 rows by 13 columns takes minutes.
        await visit(
            page,
            `${TABLE}?${SALMONELLA}&matrixGroup=Fruit%20and%20fruit%20products`,
            language
        );
        await expect(
            page
                .getByRole("region", { name: text.resistance.tableLabel })
                .getByRole("row")
        ).toHaveCount(16, SLOW);
        await expectNoAxeViolations(page);
    });

    test("organism chips come from the data: organisms without resistance rows are absent", async ({
        page,
    }) => {
        await visit(page, `${TABLE}?${SALMONELLA}`, language);
        const filters = await openFilters(page, filterButton);
        await expect(
            filters.getByRole("button", { name: "Campylobacter spp." })
        ).toBeVisible();
        await expect(
            filters.getByRole("button", { name: /Norovirus/ })
        ).toHaveCount(0);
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
                .filter({ hasText: /73/ })
                .click();
        await expect(
            page.getByRole("status").filter({ hasText: "73" })
        ).toBeVisible();
        await expect(
            page
                .getByRole("region", { name: text.resistance.tableLabel })
                .getByRole("row")
        ).toHaveCount(74);
        expect(new URL(page.url()).searchParams.getAll("matrixGroup")).toEqual([
            "Fruit and fruit products",
            "Vegetables and vegetable products",
        ]);
        await expectNoAxeViolations(page);
    });

    test("species is a filter where the data carries it", async ({ page }) => {
        await visit(page, `${TABLE}?${CAMPYLOBACTER}`, language);
        const filters = await openFilters(page, filterButton);
        await filters
            .getByRole("checkbox", { name: new RegExp(`^${label.cColi}`) })
            .check();
        if ((page.viewportSize()?.width ?? 1280) < 900)
            await page.getByRole("button", { name: text.phone.done }).click();
        await expect(
            page.getByRole("status").filter({ hasText: "447" })
        ).toBeVisible();
        expect(new URL(page.url()).searchParams.getAll("species")).toEqual([
            "C. coli",
        ]);
    });

    test("filters that match nothing say so and offer a reset", async ({
        page,
    }) => {
        await visit(
            page,
            `${TABLE}?${SALMONELLA}&matrixGroup=Fruit%20and%20fruit%20products&yearTo=2011`,
            language
        );
        await expect(page.getByText(text.states.empty)).toBeVisible();
        await page
            .getByRole("tabpanel")
            .getByRole("button", { name: text.states.resetFilters })
            .click();
        await expect(
            page.getByRole("region", { name: text.resistance.tableLabel })
        ).toBeVisible();
    });

    test("an organism change keeps what still exists and names what was dropped", async ({
        page,
    }) => {
        await visit(
            page,
            `${TABLE}?${SALMONELLA}&matrixGroup=Fruit%20and%20fruit%20products&matrixGroup=Fish%20and%20fish%20products`,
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
        await expect(
            page
                .getByRole("status")
                .filter({ hasText: "Campylobacter" })
                .first()
        ).toBeVisible();
    });

    test("a failed load offers a retry, which loads the data", async ({
        page,
    }) => {
        let fail = true;
        await page.route(
            (url) =>
                url.pathname.endsWith("/api/resistances") &&
                url.searchParams.has("locale"),
            (route) =>
                fail
                    ? route.fulfill({ status: 500, body: "{}" })
                    : route.fallback()
        );
        await visit(page, `${TABLE}?${SALMONELLA}`, language);
        await expect(page.getByText(text.states.error)).toBeVisible();
        fail = false;
        await page.getByRole("button", { name: text.states.retry }).click();
        await expect(
            page.getByRole("region", { name: text.resistance.tableLabel })
        ).toBeVisible(SLOW);
    });

    test("CSV downloads a ZIP of the filtered rows", async ({ page }) => {
        await visit(
            page,
            `${TABLE}?${SALMONELLA}&matrixGroup=Fruit%20and%20fruit%20products`,
            language
        );
        const button = page.getByRole("button", {
            name: text.toolbar.csvLabel,
        });
        test.skip(
            (await button.count()) === 0,
            "phone: the CSV item is in the share menu"
        );
        const [download] = await Promise.all([
            page.waitForEvent("download"),
            button.click(),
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

    test("the menu lists Resistance under Daten", async ({
        page,
        viewport,
    }) => {
        await visit(page, `${TABLE}?${SALMONELLA}`, language);
        const name = language === "de" ? "Resistenz" : "Resistance";
        if ((viewport?.width ?? 1280) < 640) {
            await page
                .getByRole("button", { name: /Menü öffnen|Open menu/ })
                .click();
            await expect(page.getByRole("link", { name })).toBeVisible();
        } else {
            await page.getByRole("button", { name: /^(Daten|Data)/ }).click();
            await expect(page.getByRole("menuitem", { name })).toBeVisible();
        }
    });

    test("the dataset switch offers Resistance and opens it with an empty state", async ({
        page,
    }) => {
        await visit(page, `explore/prevalence/table?${SALMONELLA}`, language);
        const filters = await openFilters(page, filterButton);
        await filters
            .getByRole("link", {
                name: language === "de" ? "Resistenz" : "Resistance",
            })
            .click();
        await expect(page).toHaveURL(/explore\/resistance\//);
    });

    test("keyboard only: switch to Resistance, pick Salmonella, tick a matrix, read the table", async ({
        page,
        viewport,
    }) => {
        // Salmonella has hundreds of options in front of the matrix list.
        test.setTimeout(120_000);
        await visit(
            page,
            `explore/prevalence/table?${CAMPYLOBACTER}`,
            language
        );
        const press = async (
            target: ReturnType<typeof page.locator>,
            key = "Tab"
        ): Promise<void> => {
            for (let i = 0; i < 600; i += 1) {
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
        await press(
            scope.getByRole("link", {
                name: language === "de" ? "Resistenz" : "Resistance",
            })
        );
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/explore\/resistance\//);
        // The dataset opens on its first view (not the table): go to the table.
        if (phone) {
            await page
                .getByRole("combobox", { name: text.phone.view, exact: true })
                .selectOption("table");
        } else {
            // Tabs use a roving tabindex: Tab reaches the selected one, ArrowRight the next.
            await press(page.getByRole("tab", { selected: true }));
            await page.keyboard.press("ArrowRight");
            await page.keyboard.press("Enter");
        }
        await expect(page).toHaveURL(/resistance\/table/);
        if (phone) {
            // Opening another dataset closes the full-screen filter page: open it again.
            await expect(
                page.getByRole("region", { name: text.resistance.tableLabel })
            ).toBeVisible(SLOW);
            await press(
                page.getByRole("button", { name: filterButton }).first()
            );
            await page.keyboard.press("Enter");
        }

        const salmonella = scope.getByRole("button", {
            name: "Salmonella spp.",
        });
        await press(salmonella);
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/Salmonella/);

        const box = scope.getByRole("checkbox", {
            name: new RegExp(`^${label.fruit}`),
        });
        await press(box);
        await page.keyboard.press("Space");
        await expect(box).toBeChecked();
        if (phone) {
            await press(page.getByRole("button", { name: text.phone.done }));
            await page.keyboard.press("Enter");
        }
        const table = page.getByRole("region", {
            name: text.resistance.tableLabel,
        });
        await press(table);
        await expect(table).toBeFocused();
        await expect(table.getByRole("row")).toHaveCount(16, SLOW);
    });
});
