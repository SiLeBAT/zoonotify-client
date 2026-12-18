import { emptyExplorerState } from "../../../../urlState";
import {
    buildBars,
    groupScheme,
    latestYear,
    resolveDrawn,
    viewOf,
    withDrawn,
    yearsOf,
} from "../bars";
import { MultiRow } from "../rows";

const row = (
    group: number,
    isolates: number,
    tested: number,
    over: Partial<MultiRow> & { matrix?: string; species?: string } = {}
): MultiRow => ({
    id: `${over.matrix ?? "m"}-${over.year ?? 2020}-${group}`,
    year: over.year ?? 2020,
    group,
    isolates,
    tested,
    dims: {
        matrix: { en: over.matrix ?? "Fresh meat", label: "Frischfleisch" },
        sampleOrigin: { en: "Broilers", label: "Masthähnchen" },
        samplingStage: { en: "Retail", label: "Einzelhandel" },
        ...(over.species
            ? { species: { en: over.species, label: over.species } }
            : {}),
    },
});

describe("multi-resistance bars", () => {
    it("splits one combination into every group of the scheme, zeros included", () => {
        const rows = [row(0, 60, 100), row(1, 25, 100), row(3, 15, 100)];
        const { bars } = buildBars(rows, 2020, groupScheme(rows), false);
        expect(bars).toHaveLength(1);
        expect(bars[0].n).toBe(100);
        expect(bars[0].name).toBe(
            "Frischfleisch – Masthähnchen – Einzelhandel"
        );
        expect(bars[0].groups.map((g) => [g.code, g.count, g.share])).toEqual([
            [0, 60, 0.6],
            [1, 25, 0.25],
            [2, 0, 0],
            [3, 15, 0.15],
            [4, 0, 0],
            [5, 0, 0],
        ]);
    });

    it("keeps combinations under N = 10 out of the bars", () => {
        const rows = [
            row(0, 9, 9, { matrix: "Small" }),
            row(0, 10, 10, { matrix: "Exactly ten" }),
        ];
        const { bars, belowMinimum } = buildBars(
            rows,
            2020,
            groupScheme(rows),
            false
        );
        expect(bars.map((b) => b.combination.matrix)).toEqual(["Exactly ten"]);
        expect(belowMinimum.map((b) => b.combination.matrix)).toEqual([
            "Small",
        ]);
    });

    it("uses the ten-group scheme for the whole organism, in every year", () => {
        const rows = [
            row(0, 10, 10, { year: 2019 }),
            row(8, 1, 10, { year: 2021 }),
        ];
        const scheme = groupScheme(rows);
        expect(scheme).toEqual([0, 1, 2, 3, 4, 6, 7, 8, 9, 10]);
        const { bars } = buildBars(rows, 2019, scheme, false);
        expect(bars[0].groups).toHaveLength(10);
    });

    it("names the species only for organisms that have one", () => {
        const rows = [row(0, 10, 10, { species: "C. coli" })];
        const bar = buildBars(rows, 2020, [0, 1, 2, 3, 4, 5], true).bars[0];
        expect(bar.name.startsWith("C. coli – ")).toBe(true);
        expect(bar.combination.species).toBe("C. coli");
        expect(bar.key.startsWith("C. coli~")).toBe(true);
    });

    it("lists the years newest first and picks the latest by default", () => {
        const rows = [
            row(0, 1, 10, { year: 2019 }),
            row(0, 1, 10, { year: 2022 }),
        ];
        expect(yearsOf(rows)).toEqual([2022, 2019]);
        expect(latestYear(rows)).toBe(2022);
    });
});

describe("drawn combinations", () => {
    const bars = ["a", "b", "c"].map(
        (matrix) =>
            buildBars(
                [row(0, 10, 10, { matrix })],
                2020,
                [0, 1, 2, 3, 4, 5],
                false
            ).bars[0]
    );
    const state = emptyExplorerState("resistance", "multi-resistance");

    it("draws everything when nothing is picked", () => {
        expect(resolveDrawn(bars, state).map((b) => b.key)).toEqual(
            bars.map((b) => b.key)
        );
    });

    it("lets shown picks win over hidden ones, else hides the hidden ones", () => {
        expect(
            resolveDrawn(bars, {
                ...state,
                combinations: [bars[1].combination],
                hiddenCombinations: [bars[1].combination],
            }).map((b) => b.key)
        ).toEqual([bars[1].key]);
        expect(
            resolveDrawn(bars, {
                ...state,
                hiddenCombinations: [bars[0].combination],
            }).map((b) => b.key)
        ).toEqual([bars[1].key, bars[2].key]);
    });

    it("writes no picks when everything is drawn, else both lists", () => {
        expect(withDrawn(state, bars, bars)).toEqual(state);
        const next = withDrawn(state, bars, [bars[0]]);
        expect(next.combinations).toEqual([bars[0].combination]);
        expect(next.hiddenCombinations).toEqual([
            bars[1].combination,
            bars[2].combination,
        ]);
    });
});

describe("viewOf and the rail's year range", () => {
    const rows = [
        row(0, 60, 100, { year: 2018 }),
        row(0, 60, 100, { year: 2020 }),
        row(0, 60, 100, { year: 2022 }),
    ];

    it("offers every year when the rail has no range", () => {
        const view = viewOf(
            rows,
            emptyExplorerState("resistance", "multi-resistance")
        );
        expect(view.years).toEqual([2022, 2020, 2018]);
    });

    it("offers only the years inside the rail's range, as Substances does", () => {
        const state = {
            ...emptyExplorerState("resistance", "multi-resistance"),
            yearFrom: 2019,
            yearTo: 2020,
        };
        const view = viewOf(rows, state);
        expect(view.years).toEqual([2020]);
        expect(view.year).toBe(2020);
    });

    it("falls back to the latest year in range when the picked year is outside it", () => {
        const state = {
            ...emptyExplorerState("resistance", "multi-resistance"),
            yearTo: 2020,
            year: 2022,
        };
        expect(viewOf(rows, state).year).toBe(2020);
    });
});
