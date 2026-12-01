import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SubstanceChart } from "../SubstanceChart";
import {
    downloadedCsv,
    resetDownloads,
    resistanceRow,
    setLanguage,
    tableCells,
} from "../__fixtures__/chartTestSupport";

jest.mock(
    "react-i18next",
    () =>
        jest.requireActual("../__fixtures__/chartTestSupport").reactI18nextMock
);
jest.mock(
    "jszip",
    () => jest.requireActual("../__fixtures__/chartTestSupport").jsZipMock
);
// The real module drags in PageLayoutComponent, whose emotion jsx pragma the
// babel test config rejects.
jest.mock("../AntibioticResistancePage.component", () => ({
    FormattedMicroorganismName: ({ microName }: { microName: string }) => (
        <span>{microName}</span>
    ),
}));

const CAECAL = "Caecal content | Broiler | Slaughterhouse";
const MEAT = "Meat, fresh | Broiler | Slaughterhouse";

const ROWS = [
    resistanceRow({
        year: 2023,
        substance: "AMP",
        matrix: "Caecal content",
        rate: 12.5,
        tested: 40,
        resistant: 5,
        ci: [4.2, 26.8],
    }),
    resistanceRow({
        year: 2023,
        substance: "CIP",
        matrix: "Meat, fresh",
        rate: 30,
        tested: 60,
        resistant: 18,
        ci: [18.9, 43.2],
    }),
    // another year: neither plotted nor downloaded
    resistanceRow({
        year: 2022,
        substance: "AMP",
        matrix: "Caecal content",
        rate: 10,
        tested: 50,
        resistant: 5,
        ci: [3.3, 21.8],
    }),
];

beforeEach(() => {
    setLanguage("en");
    resetDownloads();
});

function renderChart(): void {
    render(
        <SubstanceChart
            data={ROWS}
            year={2023}
            microorganism="E. coli"
            selectedCombinations={[CAECAL, MEAT]}
        />
    );
}

describe("SubstanceChart table alternative", () => {
    it("shows the graph as a table with exactly the values of the German data download", async () => {
        setLanguage("de");
        renderChart();

        fireEvent.click(
            screen.getByRole("button", { name: "Als Tabelle anzeigen" })
        );
        const table = screen.getByRole("table");

        fireEvent.click(screen.getByRole("button", { name: "Datenexport" }));
        await waitFor(() => expect(() => downloadedCsv("_dot_")).not.toThrow());

        expect(tableCells(table)).toEqual(downloadedCsv("_dot_"));
        expect(tableCells(table)[1]).toEqual([
            "E. coli",
            "2023",
            "Animal",
            "Broiler",
            "Slaughterhouse",
            "Faeces",
            "Caecal content",
            "AMP",
            "",
            "12,5",
            "40",
            "5",
            "4,2",
            "26,8",
        ]);
    });
});

describe("SubstanceChart accessible name", () => {
    const LABEL =
        "Substance Graph: resistance rates of E. coli by substance, 2023, 2 combinations";

    it("names the on-screen graph, its microorganism and selection, and captions its table alike", () => {
        renderChart();

        expect(screen.getByRole("img", { name: LABEL })).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Show as table" }));
        expect(screen.getByRole("table", { name: LABEL })).toBeInTheDocument();
    });
});
