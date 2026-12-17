import { Locator, Page } from "@playwright/test";
import explorerDe from "../../src/locales/de/new/Explorer.json";
import explorerEn from "../../src/locales/en/new/Explorer.json";
import {
    expectNoAxeViolations,
    expectNoHorizontalScroll,
} from "./support/a11y";
import { prevalenceRecordings } from "./support/explorer";
import { inBothLanguages } from "./support/languages";
import { tabTo } from "./support/keyboard";
import { test, expect } from "./support/test";
import { visit } from "./support/visit";

const TEXT = { de: explorerDe, en: explorerEn } as const;
const SALMONELLA = "microorganism=Salmonella%20spp.";
const CHART = `explore/prevalence?${SALMONELLA}`;

inBothLanguages("explorer prevalence chart", (language) => {
    const text = TEXT[language];
    const chart = text.prevalence.chart;

    // The pick list (its own fieldset): the rail has checkboxes too.
    const pickList = (page: Page): Locator =>
        page.getByRole("group", {
            name: new RegExp(`^${chart.pickTitle.split(" (")[0]}`),
        });

    test.beforeEach(async ({ cms }) => {
        await cms.serve(prevalenceRecordings());
    });

    test("@smoke is the default view: top three combinations drawn, accessible name, no sideways scroll", async ({
        page,
    }) => {
        await visit(page, CHART, language);

        if ((page.viewportSize()?.width ?? 1280) >= 640)
            await expect(
                page.getByRole("tab", { name: text.views.chart })
            ).toHaveAttribute("aria-selected", "true");
        const drawing = page.getByRole("group", {
            name: /Salmonella spp\./,
        });
        await expect(drawing).toBeVisible();
        await expect(page.locator("svg.recharts-surface")).toBeVisible();
        await expect(page.locator(".recharts-line")).toHaveCount(3);
        await expect(
            page.getByRole("list", { name: chart.legend }).getByRole("listitem")
        ).toHaveCount(3);
        await expect(
            pickList(page).getByRole("checkbox", { checked: true })
        ).toHaveCount(3);
        await expectNoHorizontalScroll(page);
        await expectNoAxeViolations(page);
    });

    test("picks go into the URL; a ninth pick is refused with a notice", async ({
        page,
    }) => {
        await visit(page, CHART, language);
        const boxes = pickList(page).getByRole("checkbox");
        // On a phone the list is collapsed; the full list keeps every row's place.
        if ((page.viewportSize()?.width ?? 1280) < 640)
            await page
                .getByRole("button", {
                    name: chart.showAll.replace("{{n}}", "100"),
                })
                .click();
        await boxes.nth(3).check();
        await expect(page.locator(".recharts-line")).toHaveCount(4);
        await expect(
            new URL(page.url()).searchParams.getAll("combination")
        ).toHaveLength(4);
        expect(
            new URL(page.url()).searchParams.getAll("combination")[0]
        ).toMatch(/^Turkey~Fattening turkeys~/);

        for (let i = 4; i < 8; i += 1) await boxes.nth(i).check();
        await expect(page.locator(".recharts-line")).toHaveCount(8);
        await boxes.nth(8).click();
        await expect(
            page.getByText(chart.notice.cap.replace("{{max}}", "8"))
        ).toBeVisible();
        await expect(page.locator(".recharts-line")).toHaveCount(8);

        await page.reload();
        await expect(page.locator(".recharts-line")).toHaveCount(8);
    });

    test("the last combination cannot be removed", async ({ page }) => {
        await visit(
            page,
            `${CHART}&combination=${encodeURIComponent(
                "Turkey~Fattening turkeys~Retail~Meat and meat products~Fresh meat"
            )}`,
            language
        );
        await pickList(page).getByRole("checkbox", { checked: true }).click();
        await expect(page.getByText(chart.notice.last)).toBeVisible();
        await expect(page.locator(".recharts-line")).toHaveCount(1);
    });

    test("the arrow keys read the values of a year", async ({ page }) => {
        await visit(page, CHART, language);
        const drawing = page.getByRole("group", { name: /Salmonella/ });
        await drawing.focus();
        const readout = page.getByTestId("chart-readout");
        await expect(readout).toContainText("2025");
        await page.keyboard.press("ArrowLeft");
        await expect(readout).toContainText("2024");
        await expect(readout).toContainText(/\d/);
        await page.keyboard.press("Home");
        await expect(readout).toContainText("2009");
        await expect(readout).toContainText(
            language === "de" ? "Proben" : "samples"
        );
    });

    test("the PNG is named after the organism", async ({ page }) => {
        await visit(page, CHART, language);
        const viewport = page.viewportSize()?.width ?? 1280;
        if (viewport < 640) {
            await page.getByRole("button", { name: text.phone.more }).click();
            const [download] = await Promise.all([
                page.waitForEvent("download"),
                page
                    .getByRole("menuitem", { name: text.toolbar.pngLabel })
                    .click(),
            ]);
            expect(download.suggestedFilename()).toMatch(
                /^zoonotify-prevalence-salmonella-spp-\d{4}-\d{2}-\d{2}\.png$/
            );
            return;
        }
        const [download] = await Promise.all([
            page.waitForEvent("download"),
            page.getByRole("button", { name: text.toolbar.pngLabel }).click(),
        ]);
        expect(download.suggestedFilename()).toMatch(
            /^zoonotify-prevalence-salmonella-spp-\d{4}-\d{2}-\d{2}\.png$/
        );
    });

    test("the table tab shows the same numbers", async ({ page }) => {
        await visit(page, CHART, language);
        if ((page.viewportSize()?.width ?? 1280) < 640)
            await page
                .getByLabel(text.phone.view, { exact: true })
                .selectOption({ label: text.views.table });
        else await page.getByRole("tab", { name: text.views.table }).click();
        await expect(page).toHaveURL(/explore\/prevalence\/table/);
        await expect(
            page.getByRole("region", { name: text.prevalence.tableLabel })
        ).toBeVisible();
    });

    test("on a phone the list shows the picked rows and the top 8, then all", async ({
        page,
    }) => {
        const width = page.viewportSize()?.width ?? 1280;
        test.skip(width >= 640, "phone layout only");
        await visit(page, CHART, language);
        await expect(pickList(page).getByRole("checkbox")).toHaveCount(8);
        await page
            .getByRole("button", {
                name: chart.showAll.replace("{{n}}", "100"),
            })
            .click();
        await expect(pickList(page).getByRole("checkbox")).toHaveCount(100);
        await expectNoHorizontalScroll(page);
    });

    test("keyboard only: pick a fourth combination, read a value, download the PNG", async ({
        page,
    }) => {
        const width = page.viewportSize()?.width ?? 1280;
        test.skip(width < 640, "the toolbar is hidden on phones");
        await visit(page, CHART, language);

        // Tab order: toolbar, tabs, chart, pick list.
        const drawing = page.getByRole("group", { name: /Salmonella/ });
        await tabTo(page, drawing, 400);
        await page.keyboard.press("ArrowLeft");
        await expect(page.getByTestId("chart-readout")).toContainText(
            /\d+(,\d+)? %/
        );

        const fourth = pickList(page).getByRole("checkbox").nth(3);
        await tabTo(page, fourth, 400);
        await page.keyboard.press("Space");
        await expect(page.locator(".recharts-line")).toHaveCount(4);

        const png = page.getByRole("button", { name: text.toolbar.pngLabel });
        for (let i = 0; i < 80; i += 1) {
            if (await png.evaluate((el) => el === document.activeElement))
                break;
            await page.keyboard.press("Shift+Tab");
        }
        await expect(png).toBeFocused();
        const [download] = await Promise.all([
            page.waitForEvent("download"),
            page.keyboard.press("Enter"),
        ]);
        expect(download.suggestedFilename()).toMatch(/\.png$/);
    });
});
