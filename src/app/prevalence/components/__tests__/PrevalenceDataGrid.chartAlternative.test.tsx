import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PrevalenceDataGrid } from "../PrevalenceDataGrid";
import { usePrevalenceFilters } from "../PrevalenceDataContext";
import en from "../../../../locales/en/PrevalencePage.json";
import de from "../../../../locales/de/PrevalencePage.json";

// The Prevalence Chart's text alternative is the table above it (#1972): the
// chart, drawn on a real Chart.js canvas, is named for screen readers and
// points to the table. Only the data boundary (the filter context) is mocked.

// --- jsdom polyfills: DataGrid and Chart.js both measure their containers ---
beforeAll(() => {
    global.ResizeObserver = jest.fn().mockImplementation(() => ({
        observe: () => {},
        unobserve: () => {},
        disconnect: () => {},
    }));
    Object.defineProperty(window.HTMLElement.prototype, "clientWidth", {
        configurable: true,
        value: 1000,
    });
    Object.defineProperty(window.HTMLElement.prototype, "clientHeight", {
        configurable: true,
        value: 600,
    });
});

// --- i18n: the real locale files, so a test also proves the strings exist ---
let mockLanguage: "en" | "de" = "en";

function mockTranslate(key: string, options?: Record<string, unknown>): string {
    const dict = (mockLanguage === "de" ? de : en) as Record<string, string>;
    const template = dict[key] ?? key;
    return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
        String(options?.[name] ?? "")
    );
}

jest.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: mockTranslate,
        i18n: { language: mockLanguage, changeLanguage: jest.fn() },
    }),
}));

// The search controls above the table are not part of this behaviour.
jest.mock("../DataGridControls", () => ({
    DataGridControls: () => <div />,
}));

// The grid's info useEffect calls the API on mount; keep it inert.
jest.mock("../../../shared/infrastructure/api/callApi.service", () => ({
    callApiService: jest.fn().mockResolvedValue({ data: { data: null } }),
}));

jest.mock("../PrevalenceDataContext", () => ({
    usePrevalenceFilters: jest.fn(),
}));

const entry = (
    samplingYear: number,
    sampleOrigin: string,
    matrix: string,
    percentageOfPositive: number
): Record<string, unknown> => ({
    id: `${samplingYear}-${sampleOrigin}-${matrix}`,
    microorganism: "E. coli",
    samplingYear,
    sampleOrigin,
    superCategorySampleOrigin: "Animal",
    samplingStage: "Slaughterhouse",
    matrix,
    numberOfSamples: 100,
    numberOfPositive: percentageOfPositive,
    percentageOfPositive,
    ciMin: percentageOfPositive - 2,
    ciMax: percentageOfPositive + 2,
});

const ROWS = [
    entry(2021, "Broiler", "Caecum", 10),
    entry(2022, "Broiler", "Caecum", 12),
    entry(2022, "Turkey", "Meat", 4),
];

beforeEach(() => {
    mockLanguage = "en";
    (usePrevalenceFilters as jest.Mock).mockReturnValue({
        prevalenceData: ROWS,
        loading: false,
        searchParameters: {},
        prevalenceUpdateDate: "2024-01-01",
        selectedChartMicroorganism: "E. coli",
        setSelectedChartMicroorganism: jest.fn(),
        isSearchTriggered: true,
    });
});

async function renderGrid(): Promise<void> {
    render(
        <PrevalenceDataGrid
            prevalenceData={ROWS as never}
            loading={false}
            language={mockLanguage}
        />
    );
    // Flush the prevalence-info fetch so its state update stays inside act().
    await act(async () => {});
}

describe("Prevalence Chart accessible name", () => {
    it("names the chart canvas after its microorganism, years and compared combinations", async () => {
        await renderGrid();

        expect(
            screen.getByRole("img", {
                name: "Prevalence Chart: E. coli, 2021–2022, Broiler-Caecum-Slaughterhouse; Turkey-Meat-Slaughterhouse",
            }).tagName
        ).toBe("CANVAS");
    });

    it("describes the chart canvas by its link to the data table", async () => {
        await renderGrid();

        expect(screen.getByRole("img")).toHaveAccessibleDescription(
            "Data as table"
        );
    });
});

describe("Prevalence Chart link to the data table", () => {
    it("opens the collapsed table and moves focus into it on click", async () => {
        const user = userEvent.setup();
        await renderGrid();
        const tableHeader = screen.getByRole("button", {
            name: "Prevalence Table",
        });
        await user.click(tableHeader);
        expect(tableHeader).toHaveAttribute("aria-expanded", "false");

        await user.click(screen.getByRole("button", { name: "Data as table" }));

        expect(tableHeader).toHaveAttribute("aria-expanded", "true");
        await waitFor(() =>
            expect(screen.getByRole("grid")).toContainElement(
                document.activeElement as HTMLElement
            )
        );
    });

    it("opens the collapsed table and moves focus into it from the keyboard", async () => {
        const user = userEvent.setup();
        await renderGrid();
        const tableHeader = screen.getByRole("button", {
            name: "Prevalence Table",
        });
        tableHeader.focus();
        await user.keyboard("{Enter}");
        expect(tableHeader).toHaveAttribute("aria-expanded", "false");

        screen.getByRole("button", { name: "Data as table" }).focus();
        await user.keyboard("{Enter}");

        expect(tableHeader).toHaveAttribute("aria-expanded", "true");
        await waitFor(() =>
            expect(screen.getByRole("grid")).toContainElement(
                document.activeElement as HTMLElement
            )
        );
    });
});

describe("Prevalence Chart in German", () => {
    it("names the chart and its link to the table in German", async () => {
        mockLanguage = "de";
        await renderGrid();

        const chart = screen.getByRole("img", {
            name: "Prävalenzdiagramm: E. coli, 2021–2022, Broiler-Caecum-Slaughterhouse; Turkey-Meat-Slaughterhouse",
        });
        expect(chart).toHaveAccessibleDescription("Daten als Tabelle");
        expect(
            screen.getByRole("button", { name: "Daten als Tabelle" })
        ).toBeInTheDocument();
    });
});
