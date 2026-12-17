import { Locator, Page } from "@playwright/test";
import explorerDe from "../../src/locales/de/new/Explorer.json";
import explorerEn from "../../src/locales/en/new/Explorer.json";
import {
    expectNoAxeViolations,
    expectNoHorizontalScroll,
} from "./support/a11y";
import { prevalenceRecordings, resistanceRecordings } from "./support/explorer";
import { tabTo } from "./support/keyboard";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { visit } from "./support/visit";

const TEXT = { de: explorerDe, en: explorerEn } as const;
const TREND = "explore/resistance/trend?microorganism=Salmonella%20spp.";
const SLOW = { timeout: 30_000 };

inBothLanguages("explorer resistance trend", (language) => {
    const text = TEXT[language];
    const trend = text.resistanceTrend;
    const phone = (page: Page): boolean =>
        (page.viewportSize()?.width ?? 1280) < 640;

    const pickList = (page: Page): Locator =>
        page.getByRole("group", {
            name: new RegExp(`^${trend.pickTitle.split(" (")[0]}`),
        });
    const legend = (page: Page): Locator =>
        page.getByRole("list", { name: trend.legend }).getByRole("listitem");
    const lines = (page: Page): Locator => page.locator(".recharts-line");

    test.beforeEach(async ({ cms }) => {
        await cms.serve([...prevalenceRecordings(), ...resistanceRecordings()]);
    });

    test("@smoke is the first view: top three substances highlighted, the rest grey, y axis named", async ({
        page,
    }) => {
        await visit(page, TREND, language);
        await expect(page.locator("svg.recharts-surface")).toBeVisible(SLOW);
        if (!phone(page))
            await expect(
                page.getByRole("tab", { name: text.views.trend })
            ).toHaveAttribute("aria-selected", "true");
        // Three highlighted entries plus the "other substances in grey" entry.
        await expect(legend(page)).toHaveCount(4);
        await expect(legend(page).last()).toContainText(
            trend.others.split("{{n}}")[0].trim()
        );
        expect(await lines(page).count()).toBeGreaterThan(4);
        await expect(
            pickList(page).getByRole("checkbox", { checked: true })
        ).toHaveCount(3);
        await expect(page.getByText(trend.yAxis).first()).toBeVisible();
        await expectNoHorizontalScroll(page);
        await expectNoAxeViolations(page);
    });

    test("the combination select lists N and disables combinations without a trend", async ({
        page,
    }) => {
        await visit(page, TREND, language);
        const select = page.getByRole("combobox", {
            name: trend.combination,
            exact: true,
        });
        await expect(select).toBeVisible(SLOW);
        const options = select.locator("option");
        expect(await options.count()).toBeGreaterThan(2);
        await expect(options.first()).toContainText(/N = /);
        await expect(options.first()).toBeEnabled();

        const enabled = select.locator("option:not([disabled])");
        const second = enabled.nth(1);
        const value = (await second.getAttribute("value")) as string;
        await select.selectOption(value);
        await expect
            .poll(() => new URL(page.url()).searchParams.getAll("combination"))
            .toEqual([value]);
        await page.reload();
        await expect(select).toHaveValue(value, SLOW);
    });

    test("substance picks go into the URL; a ninth is refused with a notice", async ({
        page,
    }) => {
        await visit(page, TREND, language);
        const boxes = pickList(page).getByRole("checkbox");
        await expect(boxes.first()).toBeVisible(SLOW);
        await boxes.nth(3).check();
        await expect(legend(page)).toHaveCount(5);
        expect(
            new URL(page.url()).searchParams.getAll("substance")
        ).toHaveLength(4);
        for (let i = 4; i < 8; i += 1) await boxes.nth(i).check();
        await expect(
            pickList(page).getByRole("checkbox", { checked: true })
        ).toHaveCount(8);
        await boxes.nth(8).click();
        await expect(
            page.getByText(trend.notice.cap.replace("{{max}}", "8"))
        ).toBeVisible();
        await page.reload();
        await expect(
            pickList(page).getByRole("checkbox", { checked: true })
        ).toHaveCount(8, SLOW);
    });

    test("the last highlighted substance cannot be removed", async ({
        page,
    }) => {
        await visit(page, TREND, language);
        const checked = pickList(page).getByRole("checkbox", {
            checked: true,
        });
        await expect(checked).toHaveCount(3, SLOW);
        await checked.nth(2).uncheck();
        await checked.nth(1).uncheck();
        await checked.first().click();
        await expect(page.getByText(trend.notice.last)).toBeVisible();
    });

    test("the arrow keys read the values of a year", async ({ page }) => {
        await visit(page, TREND, language);
        const drawing = page.getByRole("group", { name: /Salmonella/ });
        await expect(drawing).toBeVisible(SLOW);
        await drawing.focus();
        const readout = page.getByTestId("chart-readout");
        await expect(readout).toContainText("2025");
        await page.keyboard.press("ArrowLeft");
        await expect(readout).toContainText("2024");
        await expect(readout).toContainText(/\d+(,\d+)? %/);
    });

    test("the PNG is named after the chart", async ({ page }) => {
        test.skip(phone(page), "covered by the share menu in the CSV test");
        await visit(page, TREND, language);
        await expect(page.locator("svg.recharts-surface")).toBeVisible(SLOW);
        const [download] = await Promise.all([
            page.waitForEvent("download"),
            page.getByRole("button", { name: text.toolbar.pngLabel }).click(),
        ]);
        expect(download.suggestedFilename()).toMatch(
            /^zoonotify-resistance-trend-salmonella-spp-\d{4}-\d{2}-\d{2}\.png$/
        );
    });

    test("CSV downloads a ZIP", async ({ page }) => {
        await visit(page, TREND, language);
        await expect(page.locator("svg.recharts-surface")).toBeVisible(SLOW);
        if (phone(page)) {
            await page.getByRole("button", { name: text.phone.more }).click();
            const [download] = await Promise.all([
                page.waitForEvent("download"),
                page
                    .getByRole("menuitem", { name: text.toolbar.csvLabel })
                    .click(),
            ]);
            expect(download.suggestedFilename()).toMatch(
                /^data_package_.*\.zip$/
            );
            return;
        }
        const [download] = await Promise.all([
            page.waitForEvent("download"),
            page.getByRole("button", { name: text.toolbar.csvLabel }).click(),
        ]);
        expect(download.suggestedFilename()).toMatch(/^data_package_.*\.zip$/);
    });

    test("no data message when no combination has a trend", async ({
        page,
    }) => {
        // Year range of one year: no combination keeps two years.
        await visit(page, `${TREND}&yearFrom=2025&yearTo=2025`, language);
        await expect(page.getByText(trend.noData)).toBeVisible(SLOW);
    });

    test("keyboard only: choose a combination, highlight a fourth substance, download the CSV", async ({
        page,
    }) => {
        test.skip(phone(page), "the toolbar is hidden on phones");
        await visit(page, TREND, language);
        const select = page.getByRole("combobox", {
            name: trend.combination,
            exact: true,
        });
        await expect(select).toBeVisible(SLOW);
        await tabTo(page, select, 400);
        const before = await select.inputValue();
        await page.keyboard.press("ArrowDown");
        await expect.poll(() => select.inputValue()).not.toBe(before);
        await expect
            .poll(
                () =>
                    new URL(page.url()).searchParams.getAll("combination")
                        .length
            )
            .toBe(1);

        const fourth = pickList(page).getByRole("checkbox").nth(3);
        await tabTo(page, fourth, 400);
        await page.keyboard.press("Space");
        await expect(legend(page).first()).toBeVisible();
        expect(
            new URL(page.url()).searchParams.getAll("substance")
        ).toHaveLength(4);

        const csv = page.getByRole("button", { name: text.toolbar.csvLabel });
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
        expect(download.suggestedFilename()).toMatch(/\.zip$/);
    });

    test("redraw budget: a substance pick redraws within 200 ms at 4x CPU throttle", async ({
        page,
        browserName,
    }) => {
        test.skip(browserName !== "chromium", "CDP throttling");
        test.skip(phone(page), "desktop budget");
        await visit(page, TREND, language);
        const boxes = pickList(page).getByRole("checkbox");
        await expect(boxes.nth(4)).toBeVisible(SLOW);
        const cdp = await page.context().newCDPSession(page);
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
        try {
            const target = boxes.nth(4);
            const ms = await target.evaluate(
                (el: HTMLInputElement) =>
                    new Promise<number>((resolve) => {
                        const items = (): number =>
                            document.querySelectorAll("ul[aria-label] > li")
                                .length;
                        const before = items();
                        const start = performance.now();
                        el.click();
                        const done = (): void => {
                            if (items() !== before)
                                requestAnimationFrame(() =>
                                    requestAnimationFrame(() =>
                                        resolve(performance.now() - start)
                                    )
                                );
                            else requestAnimationFrame(done);
                        };
                        done();
                    })
            );
            expect(ms).toBeLessThan(200);
        } finally {
            await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
        }
    });
});
