import linksDe from "../../src/locales/de/new/LinkPages.json";
import linksEn from "../../src/locales/en/new/LinkPages.json";
import layoutDe from "../../src/locales/de/new/Layout.json";
import layoutEn from "../../src/locales/en/new/Layout.json";
import markdownDe from "../../src/locales/de/new/Markdown.json";
import markdownEn from "../../src/locales/en/new/Markdown.json";
import { recorded } from "./support/cms";
import {
    expectNoAxeViolations,
    expectNoHorizontalScroll,
} from "./support/a11y";
import { tabTo } from "./support/keyboard";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { visit } from "./support/visit";

const TEXT = { de: linksDe, en: linksEn } as const;
const LAYOUT = { de: layoutDe, en: layoutEn } as const;
const MARKDOWN = { de: markdownDe, en: markdownEn } as const;
const ORDER = [
    "ONLINE_TOOLS",
    "REPORTS",
    "ORGANIZATION_AND_INSTITUTES",
    "LEGAL_REGULATION",
] as const;

inBothLanguages("external links", (language) => {
    const text = TEXT[language].links;
    const newTab = MARKDOWN[language].newTab;
    const serve = recorded(
        "/api/externallinks",
        `externallinks-prod-${language}`
    );

    test("@smoke shows the cards in order, without overflow or axe violations", async ({
        page,
        cms,
    }) => {
        if (process.env.E2E_BASE_URL === undefined) await cms.serve([serve]);
        await visit(page, "links", language);
        const main = page.getByRole("main");

        await expect(
            main.getByRole("heading", { level: 1, name: text.title })
        ).toBeVisible();
        await expect(
            main.getByRole("heading", { level: 2 }).first()
        ).toBeVisible();
        await expect(page.getByRole("status")).toHaveCount(0);
        await expectNoHorizontalScroll(page);
        await expectNoAxeViolations(page);
    });

    test("groups in the fixed order with every link opening a new tab", async ({
        page,
        cms,
    }) => {
        await cms.serve([serve]);
        await visit(page, "links", language);
        const main = page.getByRole("main");

        await expect(main.getByRole("heading", { level: 2 })).toHaveText(
            ORDER.map((category) => text.category[category])
        );
        const links = await main.getByRole("link").all();
        expect(links.length).toBeGreaterThan(5);
        for (const link of links) {
            await expect(link).toHaveAttribute("target", "_blank");
            await expect(link).toHaveAttribute("rel", "noopener noreferrer");
            await expect(link).toHaveAccessibleName(
                new RegExp(`\\(${newTab}\\)$`)
            );
        }
    });

    test("hides a category without links", async ({ page, cms }) => {
        const body = {
            data: [
                {
                    category: "REPORTS",
                    content: "- [R](https://example.org/r)",
                },
                { category: "ONLINE_TOOLS", content: "  " },
            ],
        };
        await cms.serve([{ path: "/api/externallinks", body }]);
        await visit(page, "links", language);

        await expect(
            page.getByRole("main").getByRole("heading", { level: 2 })
        ).toHaveText([text.category.REPORTS]);
    });

    test("shows an error text when the CMS fails", async ({ page, cms }) => {
        await cms.serve([
            { path: "/api/externallinks", status: 500, body: {} },
        ]);
        await visit(page, "links", language);

        await expect(page.getByRole("alert")).toHaveText(text.unavailable);
        await expectNoAxeViolations(page);
    });

    test("the footer link leads here without leaving the app", async ({
        page,
        cms,
    }) => {
        await cms.serve([serve]);
        await visit(page, "", language);
        await page.evaluate(() => {
            (window as unknown as { zn: string }).zn = "same document";
        });
        const link = page
            .getByRole("contentinfo")
            .getByRole("link", { name: LAYOUT[language].footer.links });

        await tabTo(page, link);
        await page.keyboard.press("Enter");

        await expect(
            page.getByRole("heading", { level: 1, name: text.title })
        ).toBeVisible();
        expect(
            await page.evaluate(() => (window as unknown as { zn?: string }).zn)
        ).toBe("same document");
    });

    test("phone: one column of cards", async ({ page, cms }, testInfo) => {
        test.skip(
            (page.viewportSize()?.width ?? 1280) >= 640,
            "phone layout only"
        );
        await cms.serve([serve]);
        await visit(page, "links", language);
        const cards = page.getByRole("main").locator("section");
        const boxes = await cards.evaluateAll((all) =>
            all.map((el) => el.getBoundingClientRect().left)
        );
        expect(new Set(boxes).size).toBe(1);
        expect(testInfo.project.name).toContain("phone");
    });
});

inBothLanguages("data protection", (language) => {
    const text = TEXT[language].dataProtection;
    const serve = recorded(
        "/api/data-protection-declaration",
        `data-protection-prod-${language}`
    );

    test("@smoke shows the declaration, without overflow or axe violations", async ({
        page,
        cms,
    }) => {
        if (process.env.E2E_BASE_URL === undefined) await cms.serve([serve]);
        await visit(page, "data-protection", language);
        const main = page.getByRole("main");

        await expect(
            main.getByRole("heading", { level: 1, name: text.title })
        ).toBeVisible();
        await expect(
            main.getByRole("heading", { level: 2 }).first()
        ).toBeVisible();
        await expect(page.getByRole("status")).toHaveCount(0);
        await expectNoHorizontalScroll(page);
        await expectNoAxeViolations(page);
    });

    test("headings: one h1, no skipped level", async ({ page, cms }) => {
        await cms.serve([serve]);
        await visit(page, "data-protection", language);
        await expect(
            page.getByRole("main").getByRole("heading", { level: 2 }).first()
        ).toBeVisible();

        const levels = await page
            .getByRole("main")
            .locator("h1,h2,h3,h4,h5,h6")
            .evaluateAll((all) => all.map((h) => Number(h.tagName[1])));

        expect(levels.filter((level) => level === 1)).toHaveLength(1);
        expect(levels[0]).toBe(1);
        expect(Math.max(...levels)).toBeLessThanOrEqual(3);
        expect(
            levels.filter((level, i) => i > 0 && level > levels[i - 1] + 1)
        ).toEqual([]);
    });

    test("shows an error text when the CMS fails", async ({ page, cms }) => {
        await cms.serve([
            { path: "/api/data-protection-declaration", status: 500, body: {} },
        ]);
        await visit(page, "data-protection", language);

        await expect(page.getByRole("alert")).toHaveText(text.unavailable);
        await expectNoAxeViolations(page);
    });

    test("the footer link leads here without leaving the app", async ({
        page,
        cms,
    }) => {
        await cms.serve([serve]);
        await visit(page, "", language);
        const link = page
            .getByRole("contentinfo")
            .getByRole("link", {
                name: LAYOUT[language].footer.dataProtection,
            });

        await tabTo(page, link);
        await page.keyboard.press("Enter");

        await expect(
            page.getByRole("heading", { level: 1, name: text.title })
        ).toBeVisible();
    });
});
