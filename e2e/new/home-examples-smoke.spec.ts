import homeDe from "../../src/locales/de/new/Home.json";
import homeEn from "../../src/locales/en/new/Home.json";
import examples from "../../src/new/home/exampleQueries.json";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { visit } from "./support/visit";

/**
 * @smoke: every example of the home page's food-chain band finds data and opens a view that shows
 * it, with the real CMS (QA, after deploy). Runs only against a real CMS (E2E_BASE_URL set); the
 * recorded-response runs skip it. The home number must equal the explorer's own summary line.
 */
test.skip(
    process.env.E2E_BASE_URL === undefined,
    "needs the real CMS (QA after deploy)"
);

const HOME = { de: homeDe, en: homeEn } as const;
const SLOW = { timeout: 30_000 };

inBothLanguages("home examples against the real CMS", (language) => {
    const labels = HOME[language].chain.examples as Record<string, string>;

    for (const example of examples)
        test(`@smoke ${example.id}: shows a number and opens a view with the same number of data points`, async ({
            page,
        }) => {
            await visit(page, "", language);
            const link = page.getByRole("link", {
                name: new RegExp(
                    `^${labels[example.id].replace(
                        /[.*+?^${}()|[\]\\/]/g,
                        "\\$&"
                    )}`
                ),
            });
            await expect(link).toContainText(/\(\d/, SLOW);
            const shown = (await link.textContent())?.match(
                /\(([\d.,]+)\)/
            )?.[1];

            await link.click();

            await expect(page).toHaveURL(/\/explore\//);
            await expect(
                page.getByText(new RegExp(`^${shown}\\s`)).first()
            ).toBeVisible(SLOW);
            await expect(page.getByText(/^(No data|Keine Daten)/)).toHaveCount(
                0
            );
        });
});
