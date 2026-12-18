import fs from "fs";
import type { Locator, Page } from "@playwright/test";
import path from "path";
import homeDe from "../../src/locales/de/new/Home.json";
import homeEn from "../../src/locales/en/new/Home.json";
import finderDe from "../../src/locales/de/new/LinkFinder.json";
import finderEn from "../../src/locales/en/new/LinkFinder.json";
import {
    expectNoAxeViolations,
    expectNoHorizontalScroll,
} from "./support/a11y";
import { recorded } from "./support/cms";
import { prevalenceRecordings } from "./support/explorer";
import { homeRecordings } from "./support/home";
import { tabTo } from "./support/keyboard";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { visit } from "./support/visit";

const TEXT = {
    de: {
        home: homeDe,
        finder: finderDe,
        search: "Salmonellen bei Schweinen 2021",
    },
    en: { home: homeEn, finder: finderEn, search: "Salmonella in pigs 2021" },
} as const;

/** The dataset tiles: the example band's links also start with "Prävalenz"/"Prevalence". */
const tiles = (page: Page): Locator =>
    page.getByRole("region", { name: /^(Datenbestand|Data)$/ });

const recordedTotal = (name: string): number =>
    JSON.parse(
        fs.readFileSync(
            path.resolve(__dirname, "recorded", `${name}.json`),
            "utf8"
        )
    ).meta.pagination.total;

inBothLanguages("home", (language) => {
    const text = TEXT[language];

    test.beforeEach(async ({ cms }) => {
        await cms.serve([...prevalenceRecordings(), ...homeRecordings()]);
    });

    test("@smoke shows the hero, the always-on search, three dataset tiles and the news", async ({
        page,
    }) => {
        await visit(page, "", language);

        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            text.home.hero.title
        );
        await expect(page.getByRole("searchbox")).toBeVisible();
        await expect(page.getByText(text.finder.ScopeHint)).toBeVisible();
        for (const dataset of ["prevalence", "resistance", "typing"] as const)
            await expect(
                tiles(page).getByRole("link", {
                    name: new RegExp(text.home.tiles[dataset].title),
                })
            ).toHaveAttribute("href", new RegExp(`/explore/${dataset}$`));
        const news = page.getByRole("region", { name: text.home.news.title });
        await expect(news.getByRole("listitem")).toHaveCount(3);
    });

    test("the tiles show the number of data points and the year range once they arrive", async ({
        page,
    }) => {
        await visit(page, "", language);

        const tile = tiles(page).getByRole("link", {
            name: new RegExp(text.home.tiles.prevalence.title),
        });
        const total = recordedTotal("home-count-prevalences");
        await expect(tile).toContainText(
            new Intl.NumberFormat(language).format(total)
        );
        await expect(tile).toContainText(/\d{4}–\d{4}/);
    });

    test("a tile whose queries fail still opens its dataset, without numbers", async ({
        page,
        cms,
    }) => {
        await cms.serve([
            {
                ...recorded("/api/typing-results", "home-count-typing-results"),
                status: 500,
                query: { "pagination[pageSize]": "1" },
            },
        ]);
        await visit(page, "", language);

        const tile = tiles(page).getByRole("link", {
            name: new RegExp(text.home.tiles.typing.title),
        });
        await expect(tile).toBeVisible();
        await expect(tile).toHaveAttribute("href", /\/explore\/typing$/);
        await expect(
            tiles(page).getByRole("link", {
                name: new RegExp(text.home.tiles.prevalence.title),
            })
        ).toContainText(/\d{4}–\d{4}/);
        await expect(tile).not.toContainText(text.home.tiles.unit_plural);
    });

    test("keyboard only: search, follow the first result into the explorer", async ({
        page,
    }) => {
        await visit(page, "", language);

        const box = page.getByRole("searchbox");
        await tabTo(page, box);
        await page.keyboard.type(text.search);
        await page.keyboard.press("Enter");

        const status = page.getByRole("status").filter({ hasText: /\d/ });
        await expect(status.first()).toBeVisible();
        const results = page.getByRole("list").filter({
            has: page.getByRole("link", {
                name: new RegExp(text.finder.PagePrevalence),
            }),
        });
        const first = results
            .getByRole("link", { name: new RegExp(text.finder.PagePrevalence) })
            .first();
        await expect(first).toBeVisible();
        await tabTo(page, first);
        await page.keyboard.press("Enter");

        await expect(page).toHaveURL(/\/explore\/prevalence\//);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            "Salmonella spp."
        );
    });

    test("an example chip runs its search", async ({ page }) => {
        await visit(page, "", language);

        await page
            .getByRole("button", { name: text.home.examples["1"] })
            .click();

        await expect(page.getByRole("searchbox")).toHaveValue(
            text.home.examples["1"]
        );
        await expect(page.getByRole("status")).toContainText(/\d/);
    });

    test("has no WCAG 2.1 AA violations and no sideways scroll, with and without results", async ({
        page,
    }) => {
        await visit(page, "", language);
        await expect(
            tiles(page).getByRole("link", {
                name: new RegExp(text.home.tiles.prevalence.title),
            })
        ).toContainText(/\d{4}–\d{4}/);
        await expectNoAxeViolations(page);
        await expectNoHorizontalScroll(page);

        await page.getByRole("searchbox").fill(text.search);
        await page.keyboard.press("Enter");
        await expect(
            page
                .getByRole("link", {
                    name: new RegExp(text.finder.PagePrevalence),
                })
                .first()
        ).toBeVisible();
        await expectNoAxeViolations(page);
        await expectNoHorizontalScroll(page);
    });
});
