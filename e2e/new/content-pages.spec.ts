import contentDe from "../../src/locales/de/new/ContentPages.json";
import contentEn from "../../src/locales/en/new/ContentPages.json";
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

const CONTENT = { de: contentDe, en: contentEn } as const;
const MARKDOWN = { de: markdownDe, en: markdownEn } as const;

const PAGES = [
    {
        path: "microbial-counts",
        name: "microbialCounts" as const,
        endpoint: "/api/microbial-counts",
        recording: "microbial-counts",
    },
    {
        path: "antimicrobial",
        name: "antimicrobial" as const,
        endpoint: "/api/amu-page",
        recording: "amu-page",
    },
];

for (const page of PAGES) {
    inBothLanguages(`content page ${page.path}`, (language) => {
        const fallback = CONTENT[language][page.name];
        const newTab = MARKDOWN[language].newTab;
        const served = (kind: "prod" | "empty") =>
            recorded(
                page.endpoint,
                kind === "prod"
                    ? `${page.recording}-prod-${language}`
                    : `${page.recording}-empty`
            );

        test("@smoke shows the CMS text, or the fallback, without overflow", async ({
            page: browserPage,
            cms,
        }) => {
            // On QA the real CMS answers (smoke); locally the recording does.
            if (process.env.E2E_BASE_URL === undefined) {
                await cms.serve([served("prod")]);
            }
            await visit(browserPage, page.path, language);

            await expect(
                browserPage.getByRole("heading", { level: 1 })
            ).toBeVisible();
            await expect(browserPage.getByRole("status")).toHaveCount(0);
            await expectNoHorizontalScroll(browserPage);
            await expectNoAxeViolations(browserPage);
        });

        test("renders production's text: headings, images capped, other links in a new tab", async ({
            page: browserPage,
            cms,
        }) => {
            await cms.serve([served("prod")]);
            await visit(browserPage, page.path, language);
            const main = browserPage.getByRole("main");

            await expect(
                main.getByRole("heading", { level: 2 }).first()
            ).toBeVisible();
            const external = main.locator('a[target="_blank"]').first();
            await expect(external).toHaveAttribute(
                "rel",
                "noopener noreferrer"
            );
            await expect(external).toHaveAccessibleName(
                new RegExp(`\\(${newTab}\\)$`)
            );
            for (const image of await main.locator("img").all()) {
                await image.scrollIntoViewIfNeeded();
                const [shown, column] = await image.evaluate((el) => [
                    el.getBoundingClientRect().width,
                    el.closest("main")?.getBoundingClientRect().width ?? 0,
                ]);
                expect(shown).toBeLessThanOrEqual(column);
            }
            await expectNoHorizontalScroll(browserPage);
            await expectNoAxeViolations(browserPage);
        });

        test("headings: one h1, then no skipped level", async ({
            page: browserPage,
            cms,
        }) => {
            await cms.serve([served("prod")]);
            await visit(browserPage, page.path, language);
            await expect(
                browserPage
                    .getByRole("main")
                    .getByRole("heading", { level: 2 })
                    .first()
            ).toBeVisible();

            const levels = await browserPage
                .getByRole("main")
                .locator("h1,h2,h3,h4,h5,h6")
                .evaluateAll((all) => all.map((h) => Number(h.tagName[1])));

            expect(levels.filter((level) => level === 1)).toHaveLength(1);
            expect(levels[0]).toBe(1);
            expect(
                levels.filter((level, i) => i > 0 && level > levels[i - 1] + 1)
            ).toEqual([]);
        });

        test("shows the fallback text when the CMS has none", async ({
            page: browserPage,
            cms,
        }) => {
            await cms.serve([served("empty")]);
            await visit(browserPage, page.path, language);

            await expect(
                browserPage.getByRole("heading", {
                    level: 1,
                    name: fallback.title,
                })
            ).toBeVisible();
            await expect(
                browserPage.getByRole("main").getByText(fallback.text)
            ).toBeVisible();
            await expectNoHorizontalScroll(browserPage);
            await expectNoAxeViolations(browserPage);
        });

        test("keyboard only: reaches the first link of the text and it says it opens a new tab", async ({
            page: browserPage,
            cms,
        }) => {
            await cms.serve([served("prod")]);
            await visit(browserPage, page.path, language);
            const link = browserPage
                .getByRole("main")
                .getByRole("link")
                .first();

            await tabTo(browserPage, link);

            await expect(link).toBeFocused();
            await expect(link).toHaveAttribute("target", "_blank");
            await expect(link).toHaveAccessibleName(
                new RegExp(`\\(${newTab}\\)$`)
            );
        });
    });
}

inBothLanguages("content page links into ZooNotify", (language) => {
    test("a link to a built page keeps the translated URL and navigates without a reload", async ({
        page,
        cms,
    }) => {
        await cms.serve([
            {
                path: "/api/microbial-counts",
                body: {
                    data: [
                        {
                            title: "Counts",
                            description:
                                "Go to [antimicrobial use](/antimicrobial?lang=" +
                                language +
                                ") now.",
                        },
                    ],
                    meta: {},
                },
            },
            recorded("/api/amu-page", `amu-page-prod-${language}`),
        ]);
        await visit(page, "microbial-counts", language);
        await page.evaluate(() => {
            (window as unknown as { zn: string }).zn = "same document";
        });
        const link = page
            .getByRole("main")
            .getByRole("link", { name: "antimicrobial use" });

        await expect(link).not.toHaveAttribute("target", /.+/);
        await expect(link).toHaveAttribute(
            "href",
            new RegExp(`antimicrobial\\?lang=${language}$`)
        );
        await tabTo(page, link);
        await page.keyboard.press("Enter");

        await expect(page).toHaveURL(
            new RegExp(`antimicrobial\\?lang=${language}`)
        );
        await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(
            "Counts"
        );
        expect(
            await page.evaluate(() => (window as unknown as { zn?: string }).zn)
        ).toBe("same document");
    });
});
