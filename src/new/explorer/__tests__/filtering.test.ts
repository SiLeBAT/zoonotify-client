import { emptyExplorerState, ExplorerUrlState } from "../urlState";
import { SliceRow, Ref } from "../model";
import {
    filterRows,
    optionsFor,
    yearBounds,
    reconcileWithSlice,
} from "../filtering";

const r = (en: string, label = en): Ref => ({ en, label });
const row = (
    year: number,
    origin: string | null,
    matrix: string | null
): SliceRow => ({
    year,
    dims: {
        sampleOrigin: origin ? r(origin) : null,
        matrix: matrix ? r(matrix) : null,
    },
});
const rows = [
    row(2010, "Cattle", "Meat"),
    row(2011, "Cattle", "Milk"),
    row(2012, "Pig", "Meat"),
    row(2013, "Pig", null),
];
const state = (): ExplorerUrlState => emptyExplorerState("prevalence", "table");

describe("filterRows", () => {
    it("keeps everything when nothing is ticked", () => {
        expect(filterRows(rows, state())).toHaveLength(4);
    });
    it("ORs values inside one filter and ANDs across filters", () => {
        const s = state();
        s.filters.sampleOrigin = ["Cattle", "Pig"];
        s.filters.matrix = ["Meat"];
        expect(filterRows(rows, s).map((x) => x.year)).toEqual([2010, 2012]);
    });
    it("applies the year range inclusively, either end open", () => {
        const s = state();
        s.yearFrom = 2011;
        s.yearTo = 2012;
        expect(filterRows(rows, s).map((x) => x.year)).toEqual([2011, 2012]);
        s.yearTo = undefined;
        expect(filterRows(rows, s)).toHaveLength(3);
    });
});

describe("optionsFor", () => {
    it("counts a list under the other filters only, not its own", () => {
        const s = state();
        s.filters.sampleOrigin = ["Cattle"];
        s.filters.matrix = ["Meat"];
        const origin = optionsFor(rows, "sampleOrigin", s);
        expect(origin).toEqual([
            { en: "Cattle", label: "Cattle", count: 1 },
            { en: "Pig", label: "Pig", count: 1 },
        ]);
        const matrix = optionsFor(rows, "matrix", s);
        expect(matrix).toEqual([
            { en: "Meat", label: "Meat", count: 1 },
            { en: "Milk", label: "Milk", count: 1 },
        ]);
    });
    it("lists a ticked value with count 0 so it can be unticked", () => {
        const s = state();
        s.filters.sampleOrigin = ["Pig"];
        s.filters.matrix = ["Milk"];
        const origin = optionsFor(rows, "sampleOrigin", s);
        expect(origin.find((o) => o.en === "Pig")?.count).toBe(0);
    });
    it("ignores rows without a value for the dimension", () => {
        expect(optionsFor(rows, "matrix", state()).map((o) => o.en)).toEqual([
            "Meat",
            "Milk",
        ]);
    });
    it("applies the year range to the counts", () => {
        const s = state();
        s.yearFrom = 2012;
        expect(optionsFor(rows, "sampleOrigin", s)).toEqual([
            { en: "Pig", label: "Pig", count: 2 },
        ]);
    });
});

describe("yearBounds", () => {
    it("is the smallest and largest year, or null when empty", () => {
        expect(yearBounds(rows)).toEqual({ min: 2010, max: 2013 });
        expect(yearBounds([])).toBeNull();
    });
});

describe("reconcileWithSlice", () => {
    it("drops values the slice does not have and names them", () => {
        const s = state();
        s.filters.sampleOrigin = ["Cattle", "Sheep"];
        s.filters.matrix = ["Cheese"];
        s.combinations = [
            {
                superCategorySampleOrigin: "",
                sampleOrigin: "Sheep",
                samplingStage: "",
                matrixGroup: "",
                matrix: "",
            },
        ];
        const out = reconcileWithSlice(s, rows);
        expect(out.state.filters.sampleOrigin).toEqual(["Cattle"]);
        expect(out.state.filters.matrix).toEqual([]);
        expect(out.state.combinations).toEqual([]);
        expect(out.dropped).toEqual([
            { key: "sampleOrigin", value: "Sheep" },
            { key: "matrix", value: "Cheese" },
            { key: "combination", value: "-~Sheep~-~-~-" },
        ]);
    });
    it("keeps a year range that overlaps the data and drops one that does not", () => {
        const s = state();
        s.yearFrom = 2005;
        s.yearTo = 2011;
        expect(reconcileWithSlice(s, rows).state.yearFrom).toBe(2005);
        s.yearFrom = 2020;
        s.yearTo = 2022;
        const out = reconcileWithSlice(s, rows);
        expect(out.state.yearFrom).toBeUndefined();
        expect(out.state.yearTo).toBeUndefined();
        expect(out.dropped).toEqual([{ key: "year", value: "2020-2022" }]);
    });
    it("returns the same state object when nothing changed", () => {
        const s = state();
        s.filters.matrix = ["Meat"];
        expect(reconcileWithSlice(s, rows).state).toBe(s);
    });
});

describe("reconcileWithSlice with the combination dimensions of a dataset", () => {
    test("empty parts of a combination are not checked against the rows when its dataset does not use them", () => {
        const sliceRows = [
            {
                year: 2020,
                dims: {
                    sampleOrigin: { en: "Broilers", label: "Broilers" },
                    superCategorySampleOrigin: {
                        en: "Chicken",
                        label: "Chicken",
                    },
                },
            },
        ];
        const combination = {
            superCategorySampleOrigin: "",
            sampleOrigin: "Broilers",
            samplingStage: "",
            matrixGroup: "",
            matrix: "",
        };
        const picked = {
            ...emptyExplorerState("typing"),
            combinations: [combination],
        };
        expect(reconcileWithSlice(picked, sliceRows).dropped).toHaveLength(1);
        expect(
            reconcileWithSlice(picked, sliceRows, [
                "sampleOrigin",
                "samplingStage",
                "matrix",
            ]).dropped
        ).toHaveLength(0);
    });
});
