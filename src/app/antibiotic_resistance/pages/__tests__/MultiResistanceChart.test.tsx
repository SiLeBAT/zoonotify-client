import React from "react";
import {
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MultiResistanceChart } from "../MultiResistanceChart";
import type { MultiResistanceBar } from "../multiResistanceHelpers";
import {
    downloadedCsv,
    resetDownloads,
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

function bar(label: string, n: number, counts: number[]): MultiResistanceBar {
    return {
        key: label,
        name: label,
        label: `${label} (N = ${n})`,
        n,
        groups: counts.map((count, rank) => ({
            rank,
            count,
            proportion: count / n,
        })),
    };
}

const BARS = [
    bar(
        "Caecal content – Broiler – Slaughterhouse",
        170,
        [85, 17, 34, 17, 9, 8]
    ),
    bar("Meat, fresh – Broiler – Retail", 40, [20, 10, 4, 2, 2, 2]),
];

beforeEach(() => {
    setLanguage("en");
    resetDownloads();
});

function renderChart(): void {
    render(
        <MultiResistanceChart bars={BARS} year={2023} microorganism="E. coli" />
    );
}

describe("MultiResistanceChart table alternative", () => {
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
            "Caecal content – Broiler – Slaughterhouse (N = 170)",
            "sensibel",
            "85",
            "170",
            "50,0",
        ]);
    });
});

describe("MultiResistanceChart table toggle", () => {
    it("opens and closes a captioned table from the keyboard", async () => {
        const user = userEvent.setup();
        renderChart();
        const toggle = screen.getByRole("button", { name: "Show as table" });
        expect(toggle).toHaveAttribute("aria-expanded", "false");

        toggle.focus();
        await user.keyboard("{Enter}");

        const table = screen.getByRole("table", {
            name: "Multi-resistance Graph: share of E. coli isolates by resistance group, 2023, 2 combinations",
        });
        expect(
            within(table)
                .getAllByRole("columnheader")
                .map((th) => th.getAttribute("scope"))
        ).toEqual(["col", "col", "col", "col", "col"]);
        expect(toggle).toHaveAttribute("aria-expanded", "true");
        expect(toggle).toHaveAccessibleName("Hide table");

        await user.keyboard(" ");

        expect(screen.queryByRole("table")).not.toBeInTheDocument();
        expect(toggle).toHaveAttribute("aria-expanded", "false");
    });
});

describe("MultiResistanceChart accessible name", () => {
    it("names the on-screen graph, its microorganism and selection for screen readers", () => {
        renderChart();

        expect(
            screen.getByRole("img", {
                name: "Multi-resistance Graph: share of E. coli isolates by resistance group, 2023, 2 combinations",
            })
        ).toBeInTheDocument();
    });
});
