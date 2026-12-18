import explorerDe from "../../src/locales/de/new/Explorer.json";
import explorerEn from "../../src/locales/en/new/Explorer.json";
import {
    expectNoAxeViolations,
    expectNoHorizontalScroll,
} from "./support/a11y";
import { prevalenceRecordings, typingRecordings } from "./support/explorer";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { visit } from "./support/visit";

const TEXT = { de: explorerDe, en: explorerEn } as const;
const SALMONELLA = "microorganism=Salmonella%20spp.";
const MRSA =
    "microorganism=Methicillin-resistant%20Staphylococcus%20aureus%20(MRSA)";
const CHART = "explore/typing/chart";
const TABLE = "explore/typing/table";

/** Salmonella 2025 in the recording: five combinations with N >= 10, four below. */
const PICKABLE = 5;
const BELOW = 4;

inBothLanguages("explorer typing", (language) => {
    const text = TEXT[language];

    test.beforeEach(async ({ cms }) => {
        await cms.serve(typingRecordings());
    });

    test("the chart opens on the latest year with every combination of N >= 10 drawn", async ({
        page,
    }) => {
        await visit(page, `${CHART}?${SALMONELLA}`, language);

        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            "Salmonella spp."
        );
        await expect(
            page.getByRole("combobox", { name: text.typing.year, exact: true })
        ).toHaveValue("2025");
        const figure = page.getByRole("img", {
            name: text.typing.chartLabel.replace("{{year}}", "2025"),
        });
        await expect(figure).toBeVisible();
        const legend = page.getByRole("list", { name: text.typing.legend });
        // legend: ten subtypes and the lumped rest in grey, named for serovars
        await expect(
            legend.getByText("S. Enteritidis", { exact: true })
        ).toBeVisible();
        await expect(
            legend.getByText(text.typing.other.salmonella, { exact: true })
        ).toBeVisible();
        await page.getByText(/^(Kombinationen|Combinations) \(/).click();
        const picker = page.getByRole("list", {
            name: text.typing.combinationsList,
        });
        if ((page.viewportSize()?.width ?? 1280) < 600) {
            // Phone: eight rows (everything is drawn, so no picks) and a button for all of them.
            await expect(picker.getByRole("checkbox")).toHaveCount(8);
            await page
                .getByRole("button", {
                    name: text.typing.showAll.replace(
                        "{{n}}",
                        String(PICKABLE + BELOW)
                    ),
                })
                .click();
        }
        await expect(
            picker.getByRole("checkbox", { checked: true })
        ).toHaveCount(PICKABLE);
        await expect(
            picker.getByRole("checkbox", { disabled: true })
        ).toHaveCount(BELOW);
        await expectNoHorizontalScroll(page);
        await expectNoAxeViolations(page);
    });

    test("the year select writes `year`; a combination off writes one `hideCombination`", async ({
        page,
    }) => {
        await visit(page, `${CHART}?${SALMONELLA}`, language);
        await page
            .getByRole("combobox", { name: text.typing.year, exact: true })
            .selectOption("2024");
        await expect(page).toHaveURL(/[?&]year=2024/);

        await page.getByText(/^(Kombinationen|Combinations) \(/).click();
        const picker = page.getByRole("list", {
            name: text.typing.combinationsList,
        });
        const before = await page.evaluate(() => history.length);
        await picker
            .getByRole("checkbox", { disabled: false })
            .first()
            .uncheck();
        await expect(page).toHaveURL(/hideCombination=/);
        expect(new URL(page.url()).searchParams.getAll("combination")).toEqual(
            []
        );
        expect(
            new URL(page.url()).searchParams.getAll("hideCombination")
        ).toHaveLength(1);
        expect(await page.evaluate(() => history.length)).toBe(before);

        await page
            .getByRole("button", { name: text.typing.selectAll, exact: true })
            .click();
        await expect(page).not.toHaveURL(/hideCombination=|[?&]combination=/);
    });

    test("combinations from a link of the current frontend (three parts) are kept", async ({
        page,
    }) => {
        await visit(
            page,
            `${CHART}?${SALMONELLA}&combination=-~Laying%20hens~Farm~-~Faeces%2Fdust`,
            language
        );
        await page.getByText(/^(Kombinationen|Combinations) \(/).click();
        await expect(
            page
                .getByRole("list", { name: text.typing.combinationsList })
                .getByRole("checkbox", { checked: true })
        ).toHaveCount(1);
        await expect(
            page.getByText(text.states.dropped.split("{{")[0])
        ).toHaveCount(0);
    });

    test("MRSA shows clonal groups only, with their own axis and wording", async ({
        page,
    }) => {
        await visit(page, `${CHART}?${MRSA}`, language);
        const legend = page.getByRole("list", { name: text.typing.legend });
        const figure = page.getByRole("img", {
            name: new RegExp(text.typing.chartLabel.split("{{")[0]),
        });
        await expect(
            legend.getByText("non CC398", { exact: true })
        ).toBeVisible();
        await expect(
            figure.getByText(text.typing.axis.mrsa, { exact: true })
        ).toBeVisible();
    });

    test("the table lists combination, N and count and share per subtype in its own box", async ({
        page,
    }) => {
        await visit(page, `${TABLE}?${SALMONELLA}`, language);
        const table = page.getByRole("region", {
            name: text.typing.tableLabel,
        });
        await expect(
            table.getByRole("columnheader", {
                name: text.typing.columns.combination,
            })
        ).toBeVisible();
        await expect(
            table.getByRole("columnheader", { name: "N", exact: true })
        ).toBeVisible();
        await expect(
            table.getByRole("columnheader", {
                name: text.typing.other.salmonella,
            })
        ).toBeVisible();
        await expect(
            table.getByRole("row", { name: /Laying hens|Legehennen/ }).first()
        ).toContainText(/\d+ \(\d/);
        await expectNoHorizontalScroll(page);
        await expectNoAxeViolations(page);
    });

    test("CSV downloads a ZIP; PNG downloads a picture (toolbar, from 640 px)", async ({
        page,
        viewport,
    }) => {
        test.skip(
            (viewport?.width ?? 1280) < 640,
            "phone: the Share menu holds them"
        );
        await visit(page, `${CHART}?${SALMONELLA}`, language);
        const [csv] = await Promise.all([
            page.waitForEvent("download"),
            page.getByRole("button", { name: text.toolbar.csvLabel }).click(),
        ]);
        expect(csv.suggestedFilename()).toMatch(/^data_package_.*\.zip$/);
        const [png] = await Promise.all([
            page.waitForEvent("download"),
            page.getByRole("button", { name: text.toolbar.pngLabel }).click(),
        ]);
        expect(png.suggestedFilename()).toMatch(/^zoonotify-typing-.*\.png$/);
    });

    test("phone: the Share menu offers PNG, CSV and Share on the chart", async ({
        page,
        viewport,
    }) => {
        test.skip((viewport?.width ?? 1280) >= 640, "toolbar layout covers it");
        await visit(page, `${CHART}?${SALMONELLA}`, language);
        await page.getByRole("button", { name: text.phone.more }).click();
        await expect(
            page.getByRole("menuitem", { name: text.toolbar.pngLabel })
        ).toBeVisible();
        await expect(
            page.getByRole("menuitem", { name: text.toolbar.csvLabel })
        ).toBeVisible();
    });

    test("the menu lists Typing under Daten", async ({ page, viewport }) => {
        await visit(page, `${CHART}?${SALMONELLA}`, language);
        const name = language === "de" ? "Typisierung" : "Microbial typing";
        if ((viewport?.width ?? 1280) < 640) {
            await page
                .getByRole("button", { name: /Menü öffnen|Open menu/ })
                .click();
            await expect(page.getByRole("link", { name })).toBeVisible();
        } else {
            await page.getByRole("button", { name: /^(Daten|Data) ▾/ }).click();
            await expect(page.getByRole("menuitem", { name })).toBeVisible();
        }
    });

    test("the dataset switch leads from Prevalence to Typing", async ({
        page,
        cms,
        viewport,
    }) => {
        test.skip(
            (viewport?.width ?? 1280) < 900,
            "the rail shows from 900 px"
        );
        await cms.serve(prevalenceRecordings());
        await visit(page, `explore/prevalence/table?${SALMONELLA}`, language);
        await page
            .getByRole("complementary")
            .getByRole("link", { name: text.datasets.typing })
            .click();
        await expect(page).toHaveURL(/explore\/typing\/chart/);
        await expect(
            page.getByRole("combobox", { name: text.typing.year, exact: true })
        ).toBeVisible();
    });
});
