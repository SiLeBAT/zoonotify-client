import helpDe from "../../src/locales/de/new/Help.json";
import helpEn from "../../src/locales/en/new/Help.json";
import explorerDe from "../../src/locales/de/new/Explorer.json";
import explorerEn from "../../src/locales/en/new/Explorer.json";
import {
    expectNoAxeViolations,
    expectNoHorizontalScroll,
} from "./support/a11y";
import {
    helpRecordings,
    openFilters,
    prevalenceRecordings,
} from "./support/explorer";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { visit } from "./support/visit";

const HELP = { de: helpDe, en: helpEn } as const;
const EXPLORER = { de: explorerDe, en: explorerEn } as const;
const TABLE = "explore/prevalence/table?microorganism=Salmonella%20spp.";

inBothLanguages("explorer view help and filter info", (language) => {
    const help = HELP[language];
    const text = EXPLORER[language];

    test.beforeEach(async ({ cms }) => {
        await cms.serve([...prevalenceRecordings(), ...helpRecordings()]);
    });

    test("@smoke opens and closes the view's ? by keyboard, with the text and the Methodology link", async ({
        page,
        viewport,
    }) => {
        test.skip((viewport?.width ?? 1280) < 640, "phone: see the menu spec");
        await visit(page, TABLE, language);
        const toggle = page.getByRole("button", { name: help.toggle });
        await expect(toggle).toHaveAttribute("aria-expanded", "false");
        await toggle.focus();
        await page.keyboard.press("Enter");
        await expect(toggle).toHaveAttribute("aria-expanded", "true");
        const panel = page.getByRole("region", {
            name: help.panel.replace("{{view}}", text.views.table),
        });
        await expect(panel).toBeVisible();
        // The Prevalence graph's entry in the recorded explanations (id 86 de, 95 en).
        await expect(
            panel.getByRole("link", { name: help.methodology })
        ).toHaveAttribute("href", language === "de" ? /#sec-86$/ : /#sec-95$/);
        await expect(panel.getByText(/ZooNotify/).first()).toBeVisible();
        await expectNoAxeViolations(page);
        await panel.getByRole("button", { name: help.close }).focus();
        await page.keyboard.press("Enter");
        await expect(toggle).toHaveAttribute("aria-expanded", "false");
        await expect(toggle).toBeFocused();
        await expect(panel).toHaveCount(0);
    });

    test("a view whose text is missing keeps its ? and shows only the Methodology link", async ({
        page,
        cms,
        viewport,
    }) => {
        test.skip((viewport?.width ?? 1280) < 640, "phone: see the menu spec");
        await cms.serve([
            {
                path: "/api/prevalence-information",
                status: 404,
                body: { data: null, error: { status: 404 } },
            },
        ]);
        await visit(page, TABLE, language);
        await page.getByRole("button", { name: help.toggle }).click();
        const panel = page.getByRole("region", {
            name: help.panel.replace("{{view}}", text.views.table),
        });
        await expect(panel.getByText(help.none)).toBeVisible();
        await expect(
            panel.getByRole("link", { name: help.methodology })
        ).toBeVisible();
    });

    test("on a phone the ? is in the Teilen menu and the panel scrolls inside itself", async ({
        page,
        viewport,
    }) => {
        test.skip((viewport?.width ?? 1280) >= 640, "toolbar is visible here");
        await visit(page, TABLE, language);
        await page.getByRole("button", { name: text.phone.more }).click();
        await page.getByRole("menuitem", { name: help.menu }).click();
        const panel = page.getByRole("region", {
            name: help.panel.replace("{{view}}", text.views.table),
        });
        await expect(panel).toBeVisible();
        await expect(
            panel.getByRole("link", { name: help.methodology })
        ).toBeVisible();
        await expectNoHorizontalScroll(page);
        await panel.getByRole("button", { name: help.close }).click();
        await expect(panel).toHaveCount(0);
        await expect(
            page.getByRole("button", { name: text.phone.more })
        ).toBeFocused();
    });

    test("@smoke the filter i opens the CMS text in place and closes by keyboard", async ({
        page,
    }) => {
        await visit(page, TABLE, language);
        const filters = await openFilters(
            page,
            new RegExp(`^${text.phone.filter}`)
        );
        const info = filters.getByRole("button", {
            name: help.info.replace("{{name}}", text.filters.matrixGroup),
        });
        await expect(info).toHaveAttribute("aria-expanded", "false");
        await info.focus();
        await page.keyboard.press("Enter");
        await expect(info).toHaveAttribute("aria-expanded", "true");
        const body = filters.locator(`[id$="-matrixGroup-info"]`);
        await expect(body).toBeVisible();
        await expect(body).not.toBeEmpty();
        await expectNoAxeViolations(page);
        await page.keyboard.press("Escape");
        await expect(info).toHaveAttribute("aria-expanded", "false");
        await expect(info).toBeFocused();
    });

    test("the organism and the sampling year have an i too", async ({
        page,
    }) => {
        await visit(page, TABLE, language);
        const filters = await openFilters(
            page,
            new RegExp(`^${text.phone.filter}`)
        );
        await expect(
            filters.getByRole("button", {
                name: help.info.replace("{{name}}", text.rail.organism),
            })
        ).toBeVisible();
        await expect(
            filters.getByRole("button", {
                name: help.info.replace("{{name}}", text.rail.years),
            })
        ).toBeVisible();
    });

    test("the combination picker of the chart has an i", async ({ page }) => {
        await visit(
            page,
            "explore/prevalence/chart?microorganism=Salmonella%20spp.",
            language
        );
        const info = page.getByRole("button", {
            name: help.info.replace("{{name}}", help.names.combinations),
        });
        await info.focus();
        await page.keyboard.press("Enter");
        await expect(info).toHaveAttribute("aria-expanded", "true");
        await expect(page.locator("#zn-chart-picks-info")).not.toBeEmpty();
        await page.keyboard.press("Escape");
        await expect(info).toHaveAttribute("aria-expanded", "false");
        await expect(info).toBeFocused();
    });
});
