import evaluationsDe from "../../src/locales/de/new/Evaluations.json";
import evaluationsEn from "../../src/locales/en/new/Evaluations.json";
import {
    expectNoAxeViolations,
    expectNoHorizontalScroll,
} from "./support/a11y";
import {
    evaluationsRecordings,
    recordedEvaluations,
    serveUploads,
} from "./support/evaluations";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { visit } from "./support/visit";

const TEXT = { de: evaluationsDe, en: evaluationsEn } as const;

inBothLanguages("evaluations", (language) => {
    const text = TEXT[language];
    const all = recordedEvaluations(language);
    const count = (n: number): RegExp =>
        new RegExp(
            `^${n} ${
                n === 1
                    ? text.summary.split(" ")[1]
                    : text.summary_plural.split(" ")[1]
            }`
        );

    test.beforeEach(async ({ page, cms }) => {
        await cms.serve(evaluationsRecordings());
        await serveUploads(page);
    });

    /** The filters live in the rail from 900 px, else in the full-screen filter page. */
    const openFilters = async (
        page: import("@playwright/test").Page
    ): Promise<import("@playwright/test").Locator> => {
        if ((page.viewportSize()?.width ?? 1280) >= 900)
            return page.getByRole("complementary");
        await page
            .getByRole("button", {
                name: new RegExp(`^${text.phone.filter}( \\(\\d+\\))?$`),
            })
            .first()
            .click();
        return page.getByRole("dialog");
    };

    test("lists the evaluations grouped by division, everything selected", async ({
        page,
    }) => {
        await visit(page, "evaluations", language);
        await expect(
            page.getByRole("heading", { level: 1, name: text.title })
        ).toBeVisible();
        await expect(
            page.getByRole("status").filter({ hasText: count(all.length) })
        ).toBeVisible({ timeout: 30_000 });
        // Feed has no recorded evaluation, the others have.
        for (const division of ["TIERE", "LEBENSMITTEL", "MULTIPLE"])
            await expect(
                page.getByRole("heading", {
                    level: 2,
                    name: text.tokens[division as keyof typeof text.tokens],
                })
            ).toBeVisible();
        await expect(
            page.getByRole("heading", {
                level: 2,
                name: text.tokens.FUTTERMITTEL,
            })
        ).toBeVisible();
        await expect(page.getByText(text.states.noRecords)).toHaveCount(1);
    });

    test("@smoke the page loads and says how many evaluations it shows", async ({
        page,
    }) => {
        await visit(page, "evaluations", language);
        await expect(
            page.getByRole("heading", { level: 1, name: text.title })
        ).toBeVisible();
        await expect(
            page.getByRole("status").filter({ hasText: /^\d+ / })
        ).toBeVisible({ timeout: 30_000 });
    });

    test("an old production link opens with its filters applied and keeps its URL", async ({
        page,
    }) => {
        const query =
            "division=TIERE,LEBENSMITTEL&microorganism=SALMONELLA_SPP&diagramType=MDR,SUBSTANZ_GRAPH";
        const expected = all.filter(
            (row) =>
                ["TIERE", "LEBENSMITTEL"].includes(row.division) &&
                row.microorganism === "SALMONELLA_SPP" &&
                ["MDR", "SUBSTANZ_GRAPH"].includes(row.diagramType)
        );
        await visit(page, `evaluations?${query}`, language);
        await expect(
            page.getByRole("status").filter({ hasText: count(expected.length) })
        ).toBeVisible({ timeout: 30_000 });
        expect(new URL(page.url()).search).toContain(`?${query}`);
        const surface = await openFilters(page);
        const filters = surface.getByRole("group", {
            name: text.filters.division,
        });
        await expect(
            filters.getByRole("checkbox", {
                name: new RegExp(`^${text.tokens.TIERE}`),
            })
        ).toBeChecked();
        await expect(
            filters.getByRole("checkbox", {
                name: new RegExp(`^${text.tokens.MULTIPLE}`),
            })
        ).not.toBeChecked();
        const organism = surface.getByRole("group", {
            name: text.filters.microorganism,
        });
        await expect(
            organism.getByRole("checkbox", { name: /^Salmonella/ })
        ).toBeChecked();
        await expect(
            organism.getByRole("checkbox", { name: /^E\. coli/ })
        ).not.toBeChecked();
    });

    test("a change applies at once and is written to the URL", async ({
        page,
    }) => {
        await visit(page, "evaluations", language);
        const filters = await openFilters(page);
        await expect(
            filters.getByRole("button", { name: /apply|anwenden/i })
        ).toHaveCount(0);
        await filters
            .getByRole("checkbox", {
                name: new RegExp(`^${text.tokens.TIERE}`),
            })
            .uncheck();
        const rest = all.filter((row) => row.division !== "TIERE");
        await expect(page).toHaveURL(
            /division=FUTTERMITTEL,LEBENSMITTEL,MULTIPLE/
        );
        if ((page.viewportSize()?.width ?? 1280) < 900)
            await page.getByRole("button", { name: text.phone.done }).click();
        await expect(
            page.getByRole("status").filter({ hasText: count(rest.length) })
        ).toBeVisible();
        await expect(
            page.getByRole("heading", { level: 2, name: text.tokens.TIERE })
        ).toHaveCount(0);
    });

    test("an empty filter parameter means no restriction, never an error", async ({
        page,
    }) => {
        await visit(page, "evaluations?division=&matrix=", language);
        await expect(
            page.getByRole("status").filter({ hasText: count(all.length) })
        ).toBeVisible();
        await expect(
            page.getByRole("heading", { level: 2, name: text.tokens.TIERE })
        ).toBeVisible();
    });

    test("opens an evaluation: description, downloads, diagram in full size, copy title", async ({
        page,
        context,
    }) => {
        await context.grantPermissions(["clipboard-read", "clipboard-write"]);
        await visit(
            page,
            "evaluations?division=LEBENSMITTEL&microorganism=CAMPYLOBACTER_SPP",
            language
        );
        const first = all.find(
            (row) =>
                row.division === "LEBENSMITTEL" &&
                row.microorganism === "CAMPYLOBACTER_SPP"
        );
        if (!first) throw new Error("recorded data has no such evaluation");
        const title = page
            .getByRole("button", { name: first.title.slice(0, 30) })
            .first();
        await expect(title).toBeVisible({ timeout: 30_000 });
        await title.click();
        await expect(title).toHaveAttribute("aria-expanded", "true");
        const data = page
            .getByRole("link", { name: text.card.downloadData })
            .first();
        await expect(data).toHaveAttribute("href", /\/uploads\/.+\.csv$/);
        await expect(
            page.getByRole("link", { name: text.card.downloadGraph }).first()
        ).toHaveAttribute("href", /\/uploads\/.+\.(png|jpe?g)$/i);

        await page
            .getByRole("button", { name: text.card.openDiagram })
            .first()
            .click();
        const dialog = page.getByRole("dialog");
        await expect(dialog.getByRole("img")).toBeVisible();
        await expectNoAxeViolations(page);
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();

        await page
            .getByRole("button", { name: text.card.copyTitle })
            .first()
            .click();
        await expect(
            page.getByRole("status").filter({ hasText: text.card.copied })
        ).toBeAttached();
    });

    test("the How to disclosure shows the CMS text", async ({ page }) => {
        await visit(page, "evaluations", language);
        const toggle = page.getByRole("button", { name: text.howTo.title });
        await expect(toggle).toBeVisible({ timeout: 30_000 });
        await toggle.click();
        await expect(page.locator("#zn-howto")).not.toBeEmpty();
        await expect(page.locator("#zn-howto")).toContainText(/ZooNotify/);
    });

    test("no horizontal scroll, no axe violations on the page with data", async ({
        page,
    }) => {
        await visit(page, "evaluations", language);
        await expect(
            page.getByRole("status").filter({ hasText: count(all.length) })
        ).toBeVisible({ timeout: 30_000 });
        await page
            .getByRole("button", { name: all[0].title.slice(0, 30) })
            .first()
            .click();
        await expectNoHorizontalScroll(page);
        await expectNoAxeViolations(page);
    });

    test("the phone filter page narrows the results and closes on 'show n results'", async ({
        page,
    }) => {
        test.skip(
            (page.viewportSize()?.width ?? 1280) >= 900,
            "the filter page replaces the rail below 900 px"
        );
        await visit(page, "evaluations", language);
        const dialog = await openFilters(page);
        await expectNoAxeViolations(page);
        await dialog
            .getByRole("checkbox", {
                name: new RegExp(`^${text.tokens.MULTIPLE}`),
            })
            .first()
            .uncheck();
        const rest = all.filter((row) => row.division !== "MULTIPLE");
        await dialog
            .getByRole("button", {
                name: new RegExp(`${rest.length.toLocaleString(language)}`),
            })
            .click();
        await expect(dialog).toBeHidden();
        await expect(
            page.getByRole("status").filter({ hasText: count(rest.length) })
        ).toBeVisible();
    });
});
