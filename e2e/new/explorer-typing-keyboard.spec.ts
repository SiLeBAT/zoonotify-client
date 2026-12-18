import explorerDe from "../../src/locales/de/new/Explorer.json";
import explorerEn from "../../src/locales/en/new/Explorer.json";
import { prevalenceRecordings, typingRecordings } from "./support/explorer";
import { activateByKeyboard, tabTo } from "./support/keyboard";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { visit } from "./support/visit";

const TEXT = { de: explorerDe, en: explorerEn } as const;

inBothLanguages("explorer typing, keyboard only", (language) => {
    const text = TEXT[language];

    test("switch to Typing, change the year, open the Table, download the CSV", async ({
        page,
        cms,
        viewport,
    }) => {
        // Reaching the year select from the top is a long Tab walk through the rail's checklists.
        test.setTimeout(150_000);
        test.skip(
            (viewport?.width ?? 1280) < 900,
            "the keyboard path uses the rail and toolbar of the wide layout"
        );
        await cms.serve([...prevalenceRecordings(), ...typingRecordings()]);
        await visit(
            page,
            "explore/prevalence/table?microorganism=Salmonella%20spp.",
            language
        );
        // 1. switch to Typing (the rail's dataset switch)
        await activateByKeyboard(
            page,
            page
                .getByRole("complementary")
                .getByRole("link", { name: text.datasets.typing })
        );
        await expect(page).toHaveURL(/explore\/typing\/chart/);
        const year = page.getByRole("combobox", {
            name: text.typing.year,
            exact: true,
        });
        await expect(year).toBeVisible();
        // 2. change the year (native select). The page remounts on the switch, so focus is
        // back at the top and the rail's checklists come first in the tab order.
        await tabTo(page, year, 250);
        await page.keyboard.press("ArrowDown");
        await expect(page).toHaveURL(/[?&]year=\d{4}/);
        // 3. open the Table: the tabs sit above the year select and take the arrow keys (only the
        // selected tab is in the Tab order), so walk back to "Chart", then ArrowRight and Enter
        const chartTab = page.getByRole("tab", { name: text.views.chart });
        for (let i = 0; i < 40; i += 1) {
            if (await chartTab.evaluate((el) => el === document.activeElement))
                break;
            await page.keyboard.press("Shift+Tab");
        }
        await expect(chartTab).toBeFocused();
        await page.keyboard.press("ArrowRight");
        await expect(
            page.getByRole("tab", { name: text.views.table })
        ).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(
            page.getByRole("region", { name: text.typing.tableLabel })
        ).toBeVisible();
        // 4. download the CSV
        const [download] = await Promise.all([
            page.waitForEvent("download"),
            activateByKeyboard(
                page,
                page.getByRole("button", { name: text.toolbar.csvLabel })
            ),
        ]);
        expect(download.suggestedFilename()).toMatch(/\.zip$/);
    });
});
