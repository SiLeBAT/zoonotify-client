import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { SubstanceDetail } from "../SubstanceDetail";
import { callApiService } from "../../../shared/infrastructure/api/callApi.service";
import type { ResistanceApiItem } from "../resistanceHelpers";
import {
    decodeSubstanceState,
    encodeSubstanceState,
} from "../substanceUrlState";

jest.mock("../../../shared/infrastructure/api/callApi.service", () => ({
    callApiService: jest.fn(),
}));

jest.mock("../../../shared/components/layout/SidebarComponent", () => ({
    SidebarComponent: ({ children }: { children: React.ReactNode }) => (
        <div>{children}</div>
    ),
}));

// Importing the real module drags in PageLayoutComponent, whose emotion jsx
// pragma the babel test config rejects. getGroupKey only labels combinations,
// so a stand-in is enough here.
jest.mock("../SubstanceChart", () => ({
    SubstanceChart: () => <div data-testid="substance-chart" />,
    getGroupKey: (row: { sampleOrigin?: { name: string } | null }) =>
        row.sampleOrigin?.name ?? "group",
}));

jest.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) => key,
        i18n: { language: "en", changeLanguage: jest.fn() },
    }),
}));

const MICROORGANISM = "E. coli";
const SUBSTANCE_LABEL = "ANTIBIOTIC_SUBSTANCE";

/** Three substances, so "first" and "last" option are unambiguous. */
const SUBSTANCES = [
    { id: 1, name: "Ampicillin", documentId: "sub-ampicillin" },
    { id: 2, name: "Ciprofloxacin", documentId: "sub-ciprofloxacin" },
    { id: 3, name: "Tetracyclin", documentId: "sub-tetracyclin" },
];

const ROWS: ResistanceApiItem[] = SUBSTANCES.map((substance, index) => ({
    id: index + 1,
    samplingYear: 2021,
    superCategorySampleOrigin: null,
    sampleOrigin: { id: 1, name: "Tier", documentId: "origin-tier" },
    samplingStage: null,
    matrixGroup: null,
    matrix: null,
    antimicrobialSubstance: substance,
    specie: null,
    resistenzrate: 10 + index,
    anzahlGetesteterIsolate: 100,
    anzahlResistenterIsolate: 10 + index,
    minKonfidenzintervall: 1,
    maxKonfidenzintervall: 20,
})) as ResistanceApiItem[];

const mockedCallApiService = callApiService as jest.MockedFunction<
    typeof callApiService
>;

/** The substance dropdown, located via its floating label. */
function substanceCombobox(): HTMLElement {
    const label = Array.from(document.querySelectorAll("label")).find(
        (candidate) => candidate.textContent === SUBSTANCE_LABEL
    );
    if (!label) throw new Error("substance filter label not found");

    const formControl = label.closest(".MuiFormControl-root");
    return within(formControl as HTMLElement).getByRole("combobox");
}

function openSubstanceDropdown(): void {
    fireEvent.mouseDown(substanceCombobox());
}

function substanceOptions(): HTMLElement[] {
    return within(screen.getByRole("listbox")).getAllByRole("option");
}

/** The "Select All" / "Deselect All" row is always the first option. */
function toggleAllRow(): HTMLElement {
    return substanceOptions()[0];
}

function checkboxesOfSubstances(): HTMLElement[] {
    // skip the leading Select All / Deselect All row
    return substanceOptions()
        .slice(1)
        .map((option) => within(option).getByRole("checkbox"));
}

async function renderSubstanceDetail(): Promise<void> {
    window.history.replaceState(null, "", "/");
    render(
        <SubstanceDetail microorganism={MICROORGANISM} onShowMain={jest.fn()} />
    );
    // wait for the resistance fetch to settle and the filters to hydrate
    await screen.findByTestId("substance-chart");
}

beforeAll(() => {
    window.scrollTo = jest.fn();
});

beforeEach(() => {
    mockedCallApiService.mockReset();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mockedCallApiService.mockImplementation((url: string): Promise<any> => {
        if (url.includes("resistance")) {
            return Promise.resolve({ data: { data: ROWS } });
        }
        return Promise.resolve({ data: { data: [] } });
    });
});

describe("SubstanceDetail substance filter — open position", () => {
    it("focuses the first option so the list opens at the top, not the bottom", async () => {
        await renderSubstanceDetail();

        openSubstanceDropdown();

        const options = substanceOptions();
        // With MUI's default variant="selectedMenu" the *last* selected option
        // is focused, which scrolls an all-selected list to the bottom.
        expect(options[0]).toHaveFocus();
        expect(options[options.length - 1]).not.toHaveFocus();
    });

    it("still opens at the top once the user has selected only the last substance", async () => {
        await renderSubstanceDetail();

        openSubstanceDropdown();
        // clear everything, then tick only the final substance
        fireEvent.click(toggleAllRow());
        fireEvent.click(substanceOptions()[SUBSTANCES.length]);
        fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });

        openSubstanceDropdown();

        expect(substanceOptions()[0]).toHaveFocus();
    });
});

describe("SubstanceDetail substance filter — Deselect All", () => {
    it("starts with every substance selected", async () => {
        await renderSubstanceDetail();

        openSubstanceDropdown();

        expect(checkboxesOfSubstances()).toHaveLength(SUBSTANCES.length);
        checkboxesOfSubstances().forEach((checkbox) =>
            expect(checkbox).toBeChecked()
        );
        expect(toggleAllRow()).toHaveTextContent("DESELECT_ALL");
    });

    it("clears every substance instead of instantly re-selecting them", async () => {
        await renderSubstanceDetail();

        openSubstanceDropdown();
        fireEvent.click(toggleAllRow());

        checkboxesOfSubstances().forEach((checkbox) =>
            expect(checkbox).not.toBeChecked()
        );
        // the row flips back to the "select" affordance
        expect(toggleAllRow()).toHaveTextContent("SELECT_ALL");
    });

    it("empties the chart rather than charting every substance", async () => {
        await renderSubstanceDetail();

        openSubstanceDropdown();
        fireEvent.click(toggleAllRow());

        expect(screen.queryByTestId("substance-chart")).not.toBeInTheDocument();
        expect(
            screen.getByText("No data for selected filters.")
        ).toBeInTheDocument();
    });

    it("re-selects everything when Select All is clicked again", async () => {
        await renderSubstanceDetail();

        openSubstanceDropdown();
        fireEvent.click(toggleAllRow());
        fireEvent.click(toggleAllRow());

        checkboxesOfSubstances().forEach((checkbox) =>
            expect(checkbox).toBeChecked()
        );
        expect(screen.getByTestId("substance-chart")).toBeInTheDocument();
    });
});

describe("SubstanceDetail reset", () => {
    it("treats a reset as 'all substances' on the next search, not as a deliberate clear", async () => {
        await renderSubstanceDetail();

        fireEvent.click(screen.getByText("RESET FILTERS"));
        fireEvent.click(screen.getByText("SEARCH"));

        openSubstanceDropdown();

        checkboxesOfSubstances().forEach((checkbox) =>
            expect(checkbox).toBeChecked()
        );
        expect(screen.getByTestId("substance-chart")).toBeInTheDocument();
    });

    it("does not resurrect substances the user deliberately deselected", async () => {
        await renderSubstanceDetail();

        openSubstanceDropdown();
        fireEvent.click(toggleAllRow());
        fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });

        fireEvent.click(screen.getByText("SEARCH"));

        openSubstanceDropdown();
        checkboxesOfSubstances().forEach((checkbox) =>
            expect(checkbox).not.toBeChecked()
        );
    });
});

describe("SubstanceDetail filter selects", () => {
    it.each([
        "SAMPLING_YEAR",
        "ANTIBIOTIC_SUBSTANCE",
        "combinations",
        "SUPER-CATEGORY-SAMPLE-ORIGIN",
        "SAMPLE_ORIGIN",
        "SAMPLING_STAGE",
        "MATRIX_GROUP",
        "MATRIX",
    ])("exposes %s as the accessible name of its combobox", async (label) => {
        await renderSubstanceDetail();

        expect(
            screen.getByRole("combobox", {
                name: new RegExp(`^${label}(\\s|$)`),
            })
        ).toBeInTheDocument();
    });
});

/**
 * Combinations whose substances all stay under the Minimum N get no bar, so
 * the picker lists them for information only, as on the multi-resistance
 * page (#1964, #2010).
 */
describe("SubstanceDetail combinations under the Minimum N (#2010)", () => {
    /** One row per substance for a sample origin, each with `n` isolates. */
    function originRows(
        origin: string,
        n: number | number[]
    ): ResistanceApiItem[] {
        return SUBSTANCES.map((substance, index) => ({
            ...ROWS[index],
            id: 0,
            sampleOrigin: {
                id: 0,
                name: origin,
                documentId: `origin-${origin.toLowerCase()}`,
            },
            anzahlGetesteterIsolate: Array.isArray(n) ? n[index] : n,
        }));
    }

    function serveRows(rows: ResistanceApiItem[]): void {
        mockedCallApiService.mockImplementation(
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (url: string): Promise<any> =>
                Promise.resolve({
                    data: { data: url.includes("resistance") ? rows : [] },
                })
        );
    }

    it("lists a Combination under the Minimum N disabled and without a checkbox", async () => {
        serveRows([...originRows("Tier", 100), ...originRows("Kalb", 7)]);
        await renderSubstanceDetail();

        fireEvent.mouseDown(combinationCombobox());

        const lowN = combinationOption(/Kalb.*N=7, data_not_plotted/);
        expect(lowN).toHaveAttribute("aria-disabled", "true");
        expect(within(lowN).queryByRole("checkbox")).not.toBeInTheDocument();
    });

    it("keeps a Combination pickable while any of its substances reaches the Minimum N", async () => {
        // the first substance's row is under the Minimum N, the others are not
        serveRows([
            ...originRows("Tier", [7, 120, 120]),
            ...originRows("Kalb", 7),
        ]);
        await renderSubstanceDetail();

        fireEvent.mouseDown(combinationCombobox());

        const mixed = combinationOption(/Tier/);
        expect(mixed).not.toHaveAttribute("aria-disabled", "true");
        expect(within(mixed).getByRole("checkbox")).toBeChecked();
        expect(mixed).not.toHaveTextContent("data_not_plotted");
    });

    it("counts every bar shown as all selected, whatever is under the Minimum N", async () => {
        serveRows([...originRows("Tier", 100), ...originRows("Kalb", 7)]);
        await renderSubstanceDetail();
        fireEvent.mouseDown(combinationCombobox());

        fireEvent.click(combinationOption(/DESELECT_ALL/));
        fireEvent.click(combinationOption(/Tier/));

        const selectAll = combinationOption(/SELECT_ALL/);
        expect(selectAll).toHaveTextContent("DESELECT_ALL");
        const box = within(selectAll).getByRole("checkbox");
        expect(box).toBeChecked();
        expect(box).toHaveAttribute("data-indeterminate", "false");
    });

    it("still opens an older link that names a Combination under the Minimum N, dropping it", async () => {
        serveRows([...originRows("Tier", 100), ...originRows("Kalb", 7)]);
        const s = encodeSubstanceState(
            {
                microorganism: MICROORGANISM,
                selected: {},
                substanceFilter: [],
                chartYear: 2021,
                combinations: ["-|origin-tier|-|-|-", "-|origin-kalb|-|-|-"],
            },
            "en"
        );
        window.history.replaceState(null, "", `/?s=${s}`);
        render(
            <SubstanceDetail
                microorganism={MICROORGANISM}
                onShowMain={jest.fn()}
            />
        );

        await screen.findByTestId("substance-chart");

        expect(sharedCombinations()).toEqual(["-|origin-tier|-|-|-"]);
    });

    describe("with more plotted Combinations than the graph shows", () => {
        const ORIGINS = ["Tier", "Kalb", "Rind", "Huhn", "Pute", "Schwein"];
        const FIRST_FOUR_PLOTTED = [
            "-|origin-tier|-|-|-",
            "-|origin-rind|-|-|-",
            "-|origin-huhn|-|-|-",
            "-|origin-pute|-|-|-",
        ];

        beforeEach(() => {
            // Kalb, second in line, is under the Minimum N
            serveRows(
                ORIGINS.flatMap((origin) =>
                    originRows(origin, origin === "Kalb" ? 7 : 100)
                )
            );
        });

        it("starts with the first four plotted Combinations", async () => {
            await renderSubstanceDetail();

            expect(sharedCombinations()).toEqual(FIRST_FOUR_PLOTTED);
        });

        it("picks the first four plotted Combinations with Select first 4", async () => {
            await renderSubstanceDetail();
            fireEvent.mouseDown(combinationCombobox());

            fireEvent.click(combinationOption(/DESELECT_ALL_COMBINATIONS/));
            fireEvent.click(combinationOption(/SELECT_ALL_COMBINATIONS/));

            expect(sharedCombinations()).toEqual(FIRST_FOUR_PLOTTED);
        });
    });
});

/** The Combinations picker, located via its floating label. */
function combinationCombobox(): HTMLElement {
    const label = Array.from(document.querySelectorAll("label")).find(
        (candidate) => candidate.textContent === "combinations"
    );
    if (!label) throw new Error("combinations label not found");
    return within(
        label.closest(".MuiFormControl-root") as HTMLElement
    ).getByRole("combobox");
}

/** The open Combinations picker's option whose text matches `text`. */
function combinationOption(text: RegExp): HTMLElement {
    const option = within(screen.getByRole("listbox"))
        .getAllByRole("option")
        .find((candidate) => text.test(candidate.textContent ?? ""));
    if (!option) throw new Error(`no combination option matching ${text}`);
    return option;
}

/** The Combination keys the page's share link (`?s=`) currently holds. */
function sharedCombinations(): string[] {
    const s = new URLSearchParams(window.location.search).get("s");
    if (!s) throw new Error("no share link");
    return decodeSubstanceState(s)?.combinations ?? [];
}
