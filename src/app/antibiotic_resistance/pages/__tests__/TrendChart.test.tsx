import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TrendChart } from "../TrendChart";
import type { ResistanceApiItem } from "../resistanceHelpers";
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

const GROUP = (
    fields: Omit<Parameters<typeof resistanceRow>[0], "matrix">
): ResistanceApiItem => resistanceRow({ ...fields, matrix: "Caecal content" });

// One group: AMP has a trend; CIP was tested in one year only, so it gets no
// line but is still part of the data download.
const ROWS = [
    GROUP({
        year: 2021,
        substance: "AMP",
        rate: 12.5,
        tested: 40,
        resistant: 5,
        ci: [4.2, 26.8],
    }),
    GROUP({
        year: 2022,
        substance: "AMP",
        rate: 20,
        tested: 50,
        resistant: 10,
        ci: [10, 33.7],
    }),
    GROUP({
        year: 2022,
        substance: "CIP",
        rate: 6,
        tested: 50,
        resistant: 3,
        ci: [1.3, 16.5],
    }),
];

beforeEach(() => {
    setLanguage("en");
    resetDownloads();
});

function renderChart(): void {
    render(
        <TrendChart
            microorganism="E. coli"
            data={ROWS.map((r) => ({
                samplingYear: r.samplingYear,
                resistenzrate: r.resistenzrate,
                antimicrobialSubstance: r.antimicrobialSubstance?.name ?? "",
                anzahlGetesteterIsolate: r.anzahlGetesteterIsolate,
            }))}
            fullData={ROWS}
        />
    );
}

describe("TrendChart table alternative", () => {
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
        expect(
            tableCells(table)
                .slice(1)
                .map((row) => row[7])
        ).toEqual(["AMP", "AMP", "CIP"]);
        expect(tableCells(table)[1].slice(9)).toEqual([
            "12,5",
            "40",
            "5",
            "4,2",
            "26,8",
        ]);
    });
});

describe("TrendChart accessible name", () => {
    const LABEL =
        "Trend Graph: resistance rates of E. coli, Caecal content – Broiler – Slaughterhouse, 2021–2022";

    it("names the on-screen graph, its microorganism and selection, and captions its table alike", () => {
        renderChart();

        expect(screen.getByRole("img", { name: LABEL })).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Show as table" }));
        expect(screen.getByRole("table", { name: LABEL })).toBeInTheDocument();
    });
});
