import { emptyExplorerState, ExplorerUrlState } from "../../../urlState";
import { buildChartModel, ChartModel, figures } from "../models";
import { withDrawn } from "../TypingChartView";
import { TypingRow } from "../rows";

const row = (
    origin: string,
    year: number,
    sub: string,
    inSub: number,
    n: number
): TypingRow => ({
    id: `${origin}${year}${sub}`,
    year,
    subtype: sub,
    isolates: n,
    inSubtype: inSub,
    dims: {
        sampleOrigin: { en: origin, label: origin },
        matrix: { en: "Meat", label: "Meat" },
        samplingStage: { en: "Retail", label: "Retail" },
        superCategorySampleOrigin: { en: "Chicken", label: "Chicken" },
    },
});
function requireModel(model: ChartModel | null): ChartModel {
    if (!model) throw new Error("no model");
    return model;
}
const rows = [
    row("A", 2023, "x", 10, 10),
    row("A", 2024, "x", 6, 12),
    row("A", 2024, "y", 6, 12),
    row("B", 2024, "x", 5, 5),
];
const state = (): ExplorerUrlState => emptyExplorerState("typing", "chart");

test("the chart opens on the latest year; an unknown `year` falls back to it", () => {
    expect(buildChartModel(rows, state(), "t")?.year).toBe(2024);
    expect(buildChartModel(rows, { ...state(), year: 1999 }, "t")?.year).toBe(
        2024
    );
    expect(buildChartModel(rows, { ...state(), year: 2023 }, "t")?.year).toBe(
        2023
    );
});

test("below the minimum a combination is listed, not drawn, not pickable", () => {
    const model = requireModel(buildChartModel(rows, state(), "t"));
    expect(model.pickable.map((g) => g.labels.sampleOrigin)).toEqual(["A"]);
    expect(model.belowMinimum.map((g) => g.labels.sampleOrigin)).toEqual(["B"]);
    expect(model.drawn).toHaveLength(1);
});

test("the rail's year range does not cut the chart", () => {
    const model = requireModel(
        buildChartModel(rows, { ...state(), yearFrom: 2023, yearTo: 2023 }, "t")
    );
    expect(model.year).toBe(2024);
});

test("figures give one entry per combination and legend entry", () => {
    const model = requireModel(buildChartModel(rows, state(), "t"));
    const f = figures(model.drawn, model.legend);
    expect(f.map((x) => [x.subtype, x.isolates, x.share])).toEqual([
        ["x", 6, 50],
        ["y", 6, 50],
    ]);
});

test("picks: all drawn writes nothing, otherwise the drawn and the hidden lists", () => {
    const model = requireModel(
        buildChartModel([...rows, row("C", 2024, "x", 10, 10)], state(), "t")
    );
    const [a, c] = model.pickable;
    expect(withDrawn(state(), model.pickable, model.pickable)).toMatchObject({
        combinations: [],
        hiddenCombinations: [],
    });
    const only = withDrawn(state(), model.pickable, [a]);
    expect(only.combinations).toEqual([a.combination]);
    expect(only.hiddenCombinations).toEqual([c.combination]);
    expect(withDrawn(state(), model.pickable, []).combinations).toEqual([]);
});
