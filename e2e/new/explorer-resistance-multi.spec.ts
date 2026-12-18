import explorerDe from "../../src/locales/de/new/Explorer.json";
import explorerEn from "../../src/locales/en/new/Explorer.json";
import {
    expectNoAxeViolations,
    expectNoHorizontalScroll,
} from "./support/a11y";
import {
    multiResistanceRecordings,
    prevalenceRecordings,
} from "./support/explorer";
import { tabTo } from "./support/keyboard";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { visit } from "./support/visit";

const TEXT = { de: explorerDe, en: explorerEn } as const;
const MULTI = "explore/resistance/multi-resistance";
const SALMONELLA = "microorganism=Salmonella%20spp.";
const CAMPYLOBACTER = "microorganism=Campylobacter%20spp.";
const SLOW = { timeout: 20_000 };

inBothLanguages("explorer resistance multi-resistance", (language) => {
    const text = TEXT[language];
    const pickTitle =
        language === "de"
            ? /^Dargestellte Kombinationen/
            : /^Combinations drawn/;
    const layingHens = language === "de" ? /Legehennen/ : /Laying hens/;

    test.beforeEach(async ({ cms }) => {
        await cms.serve([
            ...prevalenceRecordings(),
            ...multiResistanceRecordings(),
        ]);
    });

    const table = (page: import("@playwright/test").Page) =>
        page.getByRole("region", { name: text.multi.tableLabel });
    const showTable = async (
        page: import("@playwright/test").Page
    ): Promise<void> => {
        await page.getByRole("button", { name: text.multi.showTable }).click();
        await expect(table(page)).toBeVisible();
    };

    test("shows the latest year, the legend, and the numbers as a table", async ({
        page,
    }) => {
        await visit(page, `${MULTI}?${SALMONELLA}`, language);
        const year = page.getByRole("combobox", {
            name: text.multi.year,
            exact: true,
        });
        await expect(year).toHaveValue("2025", SLOW);
        await expect(
            page
                .getByRole("list", { name: text.multi.legend })
                .getByRole("listitem")
        ).toHaveCount(6);
        await showTable(page);
        const row = table(page).getByRole("row", { name: layingHens });
        await expect(row).toBeVisible();
        // 38 of 46 isolates are susceptible: 82.6 %; N = 46.
        await expect(row.getByRole("cell").first()).toHaveText("46");
        await expect(row.getByRole("cell").nth(1)).toHaveText(
            language === "de" ? "82,6" : "82.6"
        );
        // Combinations under N = 10 are not plotted, and the note says how many.
        await expect(
            page.getByText(
                language === "de" ? /weniger als 10/ : /fewer than 10/
            )
        ).toBeVisible();
        await expect(
            table(page).getByRole("row", {
                name: language === "de" ? /Petersilie/ : /Parsley/,
            })
        ).toHaveCount(0);
    });

    test("the year select changes the bars and is written as year", async ({
        page,
    }) => {
        await visit(page, `${MULTI}?${SALMONELLA}`, language);
        const year = page.getByRole("combobox", {
            name: text.multi.year,
            exact: true,
        });
        await expect(year).toHaveValue("2025", SLOW);
        await year.selectOption("2024");
        await expect(page).toHaveURL(/year=2024/);
        await expect(year).toHaveValue("2024");
        // A shared link restores the year.
        await visit(page, `${MULTI}?${SALMONELLA}&year=2023`, language);
        await expect(year).toHaveValue("2023", SLOW);
    });

    test("opening the table moves keyboard focus into it", async ({ page }) => {
        await visit(page, `${MULTI}?${SALMONELLA}`, language);
        await page.getByRole("button", { name: text.multi.showTable }).click();
        await expect(table(page)).toBeFocused();
    });

    test("hidden combinations are written as hideCombination, and Draw all clears them", async ({
        page,
    }) => {
        await visit(page, `${MULTI}?${SALMONELLA}`, language);
        await showTable(page);
        const rows = table(page).getByRole("row", { name: layingHens });
        await expect(rows).toHaveCount(1, SLOW);
        const picks = page.getByRole("group", { name: pickTitle });
        await picks.getByRole("checkbox", { name: layingHens }).uncheck();
        await expect(page).toHaveURL(/hideCombination=/);
        await expect(rows).toHaveCount(0);
        await page.getByRole("button", { name: text.multi.drawAll }).click();
        await expect(page).not.toHaveURL(/hideCombination=/);
        await expect(rows).toHaveCount(1);
    });

    test("on a phone the pick list shows eight rows and a button for all of them", async ({
        page,
    }) => {
        test.skip(
            (page.viewportSize()?.width ?? 1280) >= 600,
            "the list is collapsed on phones only"
        );
        await visit(page, `${MULTI}?${SALMONELLA}&year=2022`, language);
        const boxes = page
            .getByRole("group", { name: pickTitle })
            .getByRole("checkbox");
        await expect(boxes).toHaveCount(8, SLOW);
        await page
            .getByRole("button", {
                name: text.multi.showAll.replace("{{n}}", "10"),
            })
            .click();
        await expect(boxes).toHaveCount(10);
        await page.getByRole("button", { name: text.multi.showFewer }).click();
        await expect(boxes).toHaveCount(8);
    });

    test("a shared link with hideCombination hides that bar", async ({
        page,
    }) => {
        await visit(page, `${MULTI}?${SALMONELLA}`, language);
        await showTable(page);
        await expect(
            table(page).getByRole("row", { name: layingHens })
        ).toHaveCount(1, SLOW);
        // The app writes the link; opening it again restores the hidden bar.
        await page
            .getByRole("group", { name: pickTitle })
            .getByRole("checkbox", { name: layingHens })
            .uncheck();
        await expect(page).toHaveURL(/hideCombination=/);
        const link = new URL(page.url());
        await visit(
            page,
            `${link.pathname.replace(/^\/(new\/)?/, "")}${link.search}`,
            language
        );
        await showTable(page);
        await expect(
            table(page).getByRole("row", { name: layingHens })
        ).toHaveCount(0, SLOW);
    });

    test("species is part of the combination for Campylobacter", async ({
        page,
    }) => {
        await visit(page, `${MULTI}?${CAMPYLOBACTER}`, language);
        await showTable(page);
        await expect(
            table(page)
                .getByRole("row", { name: /C\. coli/ })
                .first()
        ).toBeVisible(SLOW);
    });

    test("an organism without multi-resistance data says so", async ({
        page,
    }) => {
        await page.route(
            (url) => url.pathname.endsWith("/api/multi-resistances"),
            (route) =>
                route.fulfill({
                    status: 200,
                    contentType: "application/json",
                    body: JSON.stringify({
                        data: [],
                        meta: { pagination: { total: 0 } },
                    }),
                })
        );
        await visit(page, `${MULTI}?${SALMONELLA}`, language);
        await expect(page.getByText(text.multi.none)).toBeVisible(SLOW);
    });

    test("a failed load offers a retry, which loads the data", async ({
        page,
    }) => {
        let fail = true;
        await page.route(
            (url) => url.pathname.endsWith("/api/multi-resistances"),
            (route) =>
                fail
                    ? route.fulfill({ status: 500, body: "{}" })
                    : route.fallback()
        );
        await visit(page, `${MULTI}?${SALMONELLA}`, language);
        await expect(page.getByText(text.states.error)).toBeVisible(SLOW);
        fail = false;
        await page.getByRole("button", { name: text.states.retry }).click();
        await expect(
            page.getByRole("button", { name: text.multi.showTable })
        ).toBeVisible(SLOW);
    });

    test("PNG and CSV are offered; the CSV is a ZIP", async ({ page }) => {
        const csv = page.getByRole("button", { name: text.toolbar.csvLabel });
        await visit(page, `${MULTI}?${SALMONELLA}`, language);
        test.skip(
            (await csv.count()) === 0,
            "phone: the downloads are in the share menu"
        );
        await expect(
            page.getByRole("button", { name: text.toolbar.pngLabel })
        ).toBeVisible();
        await expect(
            page.getByRole("button", { name: text.multi.showTable })
        ).toBeVisible(SLOW);
        const [download] = await Promise.all([
            page.waitForEvent("download"),
            csv.click(),
        ]);
        expect(download.suggestedFilename()).toMatch(/^data_package_.*\.zip$/);
    });

    test("the label sits above its bar below 900 px, beside it above", async ({
        page,
    }) => {
        await visit(page, `${MULTI}?${SALMONELLA}`, language);
        await expect(
            page.getByRole("button", { name: text.multi.showTable })
        ).toBeVisible(SLOW);
        const width = page.viewportSize()?.width ?? 1280;
        const label = page
            .locator(".recharts-yAxis text")
            .filter({ hasText: layingHens })
            .first();
        await expect(label).toBeVisible();
        const l = (await label.boundingBox())!;
        const bars = page.locator(".recharts-bar-rectangle");
        const boxes = [];
        for (let i = 0; i < (await bars.count()); i += 1) {
            const box = await bars.nth(i).boundingBox();
            if (box && box.width > 0) boxes.push(box);
        }
        if (width < 900) {
            // Its own bar is the nearest one below the label's bottom edge.
            const below = boxes
                .filter((box) => box.y >= l.y + l.height - 2)
                .sort((x, y) => x.y - y.y)[0];
            expect(below).toBeDefined();
            expect(below.y - (l.y + l.height)).toBeLessThan(40);
        } else {
            // Beside it: a bar that starts right of the label's end, level with it.
            const level = boxes.find(
                (box) =>
                    box.y <= l.y + l.height / 2 &&
                    l.y + l.height / 2 <= box.y + box.height
            );
            expect(level).toBeDefined();
            expect(l.x + l.width).toBeLessThanOrEqual(level!.x + 1);
        }
        await expectNoHorizontalScroll(page);
    });

    test("has no accessibility violations, with the table open", async ({
        page,
    }) => {
        await visit(page, `${MULTI}?${SALMONELLA}`, language);
        await showTable(page);
        await expectNoAxeViolations(page);
    });

    test("keyboard only: change the year, open the table, download the CSV", async ({
        page,
    }) => {
        const width = page.viewportSize()?.width ?? 1280;
        test.skip(width < 900, "the toolbar is hidden on phones");
        test.setTimeout(120_000);
        await visit(page, `${MULTI}?${SALMONELLA}`, language);
        const year = page.getByRole("combobox", {
            name: text.multi.year,
            exact: true,
        });
        await expect(year).toHaveValue("2025", SLOW);
        await tabTo(page, year, 400);
        await page.keyboard.press("ArrowDown");
        await expect(page).toHaveURL(/year=/);
        const toggle = page.getByRole("button", { name: text.multi.showTable });
        await tabTo(page, toggle, 40);
        await page.keyboard.press("Enter");
        await expect(table(page)).toBeVisible();
        const csv = page.getByRole("button", { name: text.toolbar.csvLabel });
        // The toolbar sits in front of the view: walk back to it.
        for (let i = 0; i < 400; i += 1) {
            if (await csv.evaluate((el) => el === document.activeElement))
                break;
            await page.keyboard.press("Shift+Tab");
        }
        await expect(csv).toBeFocused();
        const [download] = await Promise.all([
            page.waitForEvent("download"),
            page.keyboard.press("Enter"),
        ]);
        expect(download.suggestedFilename()).toMatch(/^data_package_.*\.zip$/);
    });
});
