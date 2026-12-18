import fs from "fs";
import path from "path";
import homeDe from "../../src/locales/de/new/Home.json";
import homeEn from "../../src/locales/en/new/Home.json";
import examples from "../../src/new/home/exampleQueries.json";
import { CmsRecording } from "./support/cms";
import { prevalenceRecordings } from "./support/explorer";
import { exampleRecording, homeRecordings } from "./support/home";
import { tabTo } from "./support/keyboard";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { visit } from "./support/visit";
import type { Page } from "@playwright/test";

const HOME = { de: homeDe, en: homeEn } as const;

const recordedTotal = (id: string): number =>
    JSON.parse(
        fs.readFileSync(
            path.resolve(__dirname, "recorded", `home-example-${id}.json`),
            "utf8"
        )
    ).meta.pagination.total;

/** The recording of one example, answered with another status or total. */
const changed = (
    id: string,
    change: { status?: number; total?: number }
): CmsRecording => {
    const base = exampleRecording(id);
    return {
        ...base,
        status: change.status ?? base.status,
        body:
            change.total === undefined
                ? base.body
                : { data: [], meta: { pagination: { total: change.total } } },
    };
};

inBothLanguages("home examples", (language) => {
    const text = HOME[language];
    const label = (id: string): string =>
        (text.chain.examples as Record<string, string>)[id];
    const link = (page: Page, id: string) =>
        page.getByRole("link", { name: new RegExp(`^${escape(label(id))}`) });

    test.beforeEach(async ({ cms }) => {
        await cms.serve([...prevalenceRecordings(), ...homeRecordings()]);
    });

    test("@smoke shows the examples in three stages, each with its number of data points", async ({
        page,
    }) => {
        await visit(page, "", language);

        for (const stage of ["feed", "animals", "food"] as const)
            await expect(
                page.getByRole("heading", {
                    level: 3,
                    name: text.chain.stages[stage],
                })
            ).toBeVisible();
        for (const example of examples) {
            const target = link(page, example.id);
            await expect(target).toHaveAttribute(
                "href",
                new RegExp(`^.*/explore/(prevalence|resistance)/`)
            );
            await expect(target).toContainText(
                `(${new Intl.NumberFormat(language).format(
                    recordedTotal(example.id)
                )})`
            );
        }
    });

    test("an example with a count of 0 is hidden", async ({ page, cms }) => {
        await cms.serve([changed("food-stec-cereals", { total: 0 })]);
        await visit(page, "", language);

        await expect(link(page, "feed-salmonella")).toContainText(/\(\d/);
        await expect(link(page, "food-stec-cereals")).toHaveCount(0);
        await expect(link(page, "food-listeria-fish")).toBeVisible();
    });

    test("an example whose query fails is shown without a number", async ({
        page,
        cms,
    }) => {
        await cms.serve([changed("feed-salmonella", { status: 500 })]);
        await visit(page, "", language);

        await expect(link(page, "food-listeria-fish")).toContainText(/\(\d/);
        const failed = link(page, "feed-salmonella");
        await expect(failed).toBeVisible();
        await expect(failed).not.toContainText("(");
    });

    test("keyboard only: opens an example from each stage", async ({
        page,
    }) => {
        // Salmonella and Campylobacter are the organisms with recorded explorer data.
        const opened = [
            ["feed-salmonella", "Salmonella spp."],
            ["animals-campylobacter-poultry", "Campylobacter spp."],
            ["food-salmonella-pig", "Salmonella spp."],
        ] as const;
        for (const [id, organism] of opened) {
            await visit(page, "", language);
            const target = link(page, id);
            await expect(target).toContainText(/\(\d/);
            await tabTo(page, target, 80);
            await page.keyboard.press("Enter");

            await expect(page).toHaveURL(/\/explore\/prevalence\/chart\?/);
            await expect(page.getByRole("heading", { level: 1 })).toHaveText(
                organism
            );
        }
    });
});

const escape = (value: string): string =>
    value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
