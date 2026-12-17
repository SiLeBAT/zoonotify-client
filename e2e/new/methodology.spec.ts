import methodologyDe from "../../src/locales/de/new/Methodology.json";
import methodologyEn from "../../src/locales/en/new/Methodology.json";
import { recorded } from "./support/cms";
import {
    expectNoAxeViolations,
    expectNoHorizontalScroll,
} from "./support/a11y";
import { tabTo } from "./support/keyboard";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { visit } from "./support/visit";

const TEXT = { de: methodologyDe, en: methodologyEn } as const;
/** An entry that holds cut-off terms, and an entry without: by production's titles. */
const AMR_ENTRY = { de: "Antibiotikaresistenz", en: "Antibiotic resistance" };
const GRAPH_ENTRY = { de: "Prävalenzgraph", en: "Prevalence graph" };
/** `sec-<id>` anchors differ per language (production's ids). */
const GRAPH_ANCHOR = { de: "sec-86", en: "sec-95" };
const AMR_ANCHOR = { de: "sec-44", en: "sec-53" };

inBothLanguages("methodology", (language) => {
    const text = TEXT[language];
    const serve = (cms: {
        serve: (r: ReturnType<typeof recorded>[]) => Promise<void>;
    }): Promise<void> =>
        cms.serve([
            recorded("/api/explanations", `explanations-prod-${language}`),
            recorded(
                "/api/resistance-tables",
                `resistance-tables-prod-${language}`
            ),
        ]);

    test("@smoke lists the sections in order with an index, without overflow", async ({
        page,
        cms,
    }) => {
        if (process.env.E2E_BASE_URL === undefined) await serve(cms);
        await visit(page, "methodology", language);
        const main = page.getByRole("main");

        await expect(
            main.getByRole("heading", { level: 1, name: text.title })
        ).toBeVisible();
        await expect(main.getByRole("status")).toHaveCount(0);
        const sections = await main
            .getByRole("heading", { level: 2 })
            .allTextContents();
        expect(sections).toEqual([
            text.sections.BACKGROUND,
            text.sections.METHODS,
            text.sections.GRAPHS,
            text.sections.DATA,
        ]);
        await expect(
            main.getByRole("navigation", { name: text.index })
        ).toBeVisible();
        await expectNoHorizontalScroll(page);
        await expectNoAxeViolations(page);
    });

    test("#<anchor> opens and scrolls to the entry; the old sec-<id> form works", async ({
        page,
        cms,
    }) => {
        await serve(cms);
        await visit(page, `methodology#${GRAPH_ANCHOR[language]}`, language);
        const entry = page.getByRole("button", {
            name: GRAPH_ENTRY[language],
            exact: true,
        });

        await expect(entry).toHaveAttribute("aria-expanded", "true");
        await expect(entry).toBeInViewport();
        await expect(
            page.getByRole("button", { name: AMR_ENTRY[language], exact: true })
        ).toHaveAttribute("aria-expanded", "false");
        await expectNoHorizontalScroll(page);
        await expectNoAxeViolations(page);
    });

    test("opening an entry sets the hash and closing removes it, keeping the query", async ({
        page,
        cms,
    }) => {
        await serve(cms);
        await visit(page, "methodology", language);
        const entry = page.getByRole("button", {
            name: GRAPH_ENTRY[language],
            exact: true,
        });

        await entry.click();
        await expect(entry).toHaveAttribute("aria-expanded", "true");
        await expect(page).toHaveURL(
            new RegExp(`\\?lang=${language}#${GRAPH_ANCHOR[language]}$`)
        );

        await entry.click();
        await expect(entry).toHaveAttribute("aria-expanded", "false");
        await expect(page).toHaveURL(new RegExp(`\\?lang=${language}$`));
    });

    test("headings: one h1, then no skipped level, with an entry open", async ({
        page,
        cms,
    }) => {
        await serve(cms);
        await visit(page, `methodology#${AMR_ANCHOR[language]}`, language);
        await expect(
            page.getByRole("button", { name: AMR_ENTRY[language], exact: true })
        ).toHaveAttribute("aria-expanded", "true");

        const levels = await page
            .getByRole("main")
            .locator("h1,h2,h3,h4,h5,h6")
            .evaluateAll((all) => all.map((h) => Number(h.tagName[1])));
        expect(levels.filter((level) => level === 1)).toHaveLength(1);
        expect(levels[0]).toBe(1);
        expect(
            levels.filter((level, i) => i > 0 && level > levels[i - 1] + 1)
        ).toEqual([]);
    });

    test("a term opens the cut-off dialog with the table and a CSV download", async ({
        page,
        cms,
    }) => {
        await serve(cms);
        await visit(page, `methodology#${AMR_ANCHOR[language]}`, language);

        await page
            .getByRole("button", { name: /Escherichia coli/ })
            .first()
            .click();
        const dialog = page.getByRole("dialog");
        await expect(dialog).toBeVisible();
        await expect(
            dialog.getByRole("columnheader", { name: text.cutOffs.substance })
        ).toBeVisible();
        await expect(
            dialog.getByRole("rowheader", { name: "GEN" })
        ).toBeVisible();
        await expect(
            dialog.getByRole("columnheader", { name: "2025" })
        ).toBeVisible();

        const download = page.waitForEvent("download");
        await dialog
            .getByRole("button", { name: text.cutOffs.download })
            .click();
        expect((await download).suggestedFilename()).toBe(
            "cut-off-table-1.csv"
        );
        await expectNoAxeViolations(page);
    });

    test("keyboard only: jump to a section from the index, open the cut-off dialog, close it", async ({
        page,
        cms,
    }) => {
        await serve(cms);
        await visit(page, "methodology", language);

        const indexLink = page
            .getByRole("navigation", { name: text.index })
            .getByRole("link", { name: AMR_ENTRY[language], exact: true });
        await tabTo(page, indexLink);
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(new RegExp(`#${AMR_ANCHOR[language]}$`));
        await expect(
            page.getByRole("button", { name: AMR_ENTRY[language], exact: true })
        ).toHaveAttribute("aria-expanded", "true");

        const term = page
            .getByRole("button", { name: /Escherichia coli/ })
            .first();
        await tabTo(page, term, 120);
        await page.keyboard.press("Enter");
        await expect(page.getByRole("dialog")).toBeVisible();

        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toHaveCount(0);
        await expect(term).toBeFocused();
    });

    test("on a phone: the index is a chip row and the dialog is full screen with its table scrolling inside", async ({
        page,
        cms,
        viewport,
    }) => {
        test.skip(!viewport || viewport.width >= 640, "phone layout only");
        await serve(cms);
        await visit(page, `methodology#${AMR_ANCHOR[language]}`, language);
        const index = page.getByRole("navigation", { name: text.index });

        const top = await index.evaluate((el) => ({
            sticky: getComputedStyle(el).position,
            scrolls: el.querySelector("ul")!.scrollWidth > el.clientWidth,
            row: el.querySelector("ul")!.getBoundingClientRect().height < 120,
        }));
        expect(top).toEqual({ sticky: "sticky", scrolls: true, row: true });

        await page
            .getByRole("button", { name: /Escherichia coli/ })
            .first()
            .click();
        const dialog = page.getByRole("dialog");
        const paper = dialog.locator(
            "xpath=ancestor-or-self::*[contains(@class,'MuiDialog-paper')]"
        );
        await expect(dialog).toBeVisible();
        const size = await paper.first().boundingBox();
        expect(size?.width).toBe(viewport?.width);
        expect(size?.height).toBe(viewport?.height);
        await expectNoHorizontalScroll(page);
        const region = dialog.getByRole("region", {
            name: text.cutOffs.tableLabel,
        });
        expect(
            await region.evaluate((el) => el.scrollWidth > el.clientWidth)
        ).toBe(true);
    });

    test("states: an unreachable CMS shows a notice", async ({ page, cms }) => {
        await cms.serve([
            {
                path: "/api/explanations",
                status: 502,
                body: {},
            },
        ]);
        await visit(page, "methodology", language);
        await expect(page.getByRole("alert")).toHaveText(text.loadError);
    });
});
