import { PrevalenceRow } from "../../rows";
import {
    buildSeries,
    chartData,
    listedSeries,
    MAX_PICKS,
    resolvePicks,
    slugOf,
    togglePick,
    yearTicks,
} from "../series";

let n = 0;
const row = (
    matrix: string,
    year: number,
    samples: number | null,
    percent: number | null = 10,
    extra: Partial<PrevalenceRow> = {}
): PrevalenceRow => ({
    id: `r${n++}`,
    year,
    organism: { en: "Salmonella spp.", label: "Salmonella spp." },
    dims: {
        sampleOrigin: { en: "Cattle", label: "Rind" },
        matrix: { en: matrix, label: `${matrix} de` },
        samplingStage: null,
    },
    samples,
    positives: 1,
    percentPositive: percent,
    ciMin: 5,
    ciMax: 15,
    ...extra,
});

describe("buildSeries", () => {
    it("groups by combination, orders by samples and labels in the slice language", () => {
        const series = buildSeries([
            row("A", 2020, 10),
            row("B", 2020, 500),
            row("A", 2019, 20),
        ]);
        expect(series.map((s) => s.key)).toEqual([
            "-~Cattle~-~-~B",
            "-~Cattle~-~-~A",
        ]);
        expect(series[1].totalSamples).toBe(30);
        expect(series[1].points.map((p) => p.year)).toEqual([2019, 2020]);
        expect(series[0].label).toBe("Rind · B de");
    });

    it("leaves out rows without a percentage: nothing was measured there", () => {
        const series = buildSeries([
            row("A", 2020, 10, null),
            row("A", 2021, 5),
        ]);
        expect(series[0].points.map((p) => p.year)).toEqual([2021]);
        expect(buildSeries([row("A", 2020, 10, null)])).toEqual([]);
    });

    it("keeps the row with more samples when a year is there twice", () => {
        const [s] = buildSeries([row("A", 2020, 10, 1), row("A", 2020, 90, 2)]);
        expect(s.points).toHaveLength(1);
        expect(s.points[0].percent).toBe(2);
    });
});

describe("resolvePicks", () => {
    const series = buildSeries(
        ["A", "B", "C", "D", "E"].map((m, i) => row(m, 2020, 100 - i))
    );

    it("takes the top 3 by samples when the URL names none", () => {
        expect(
            resolvePicks([], series).map((s) => s.combination.matrix)
        ).toEqual(["A", "B", "C"]);
    });

    it("keeps the URL's order and ignores combinations that are not in the data", () => {
        const picks = resolvePicks(
            [
                series[3].combination,
                { ...series[0].combination, matrix: "gone" },
                series[1].combination,
            ],
            series
        );
        expect(picks.map((s) => s.combination.matrix)).toEqual(["D", "B"]);
    });

    it("falls back to the defaults when none of the URL's picks exists any more", () => {
        const picks = resolvePicks(
            [{ ...series[0].combination, matrix: "gone" }],
            series
        );
        expect(picks).toHaveLength(3);
    });
});

describe("togglePick", () => {
    const series = buildSeries(
        Array.from({ length: 10 }, (_, i) => row(`M${i}`, 2020, 100 - i))
    );
    it("adds, removes, refuses a ninth and the last removal", () => {
        const two = series.slice(0, 2);
        expect(togglePick(two, series[2])).toEqual({
            kind: "changed",
            picks: series.slice(0, 3),
        });
        expect(togglePick(two, series[0])).toEqual({
            kind: "changed",
            picks: [series[1]],
        });
        expect(togglePick([series[0]], series[0])).toEqual({ kind: "last" });
        expect(togglePick(series.slice(0, MAX_PICKS), series[8])).toEqual({
            kind: "cap",
        });
    });
});

describe("listedSeries", () => {
    const series = buildSeries(
        Array.from({ length: 12 }, (_, i) => row(`M${i}`, 2020, 100 - i))
    );
    it("collapsed: picked rows first, then the top ones up to 8", () => {
        const listed = listedSeries(series, [series[10]], true);
        expect(listed).toHaveLength(8);
        expect(listed[0]).toBe(series[10]);
        expect(listed[1]).toBe(series[0]);
    });
    it("expanded: every combination", () => {
        expect(listedSeries(series, [], false)).toHaveLength(12);
    });
});

describe("yearTicks", () => {
    const years = Array.from({ length: 17 }, (_, i) => 2009 + i);
    it("keeps all years when they fit, else the first, the last and an even spread", () => {
        expect(yearTicks([2020, 2021], 5)).toEqual([2020, 2021]);
        const ticks = yearTicks(years, 4);
        expect(ticks).toHaveLength(4);
        expect(ticks[0]).toBe(2009);
        expect(ticks[3]).toBe(2025);
    });
});

describe("chartData", () => {
    it("has no value for a pick in a year where it was not sampled", () => {
        const picks = buildSeries([row("A", 2019, 10), row("B", 2020, 10)]);
        const data = chartData(picks);
        expect(data).toHaveLength(2);
        const a = picks.findIndex((s) => s.combination.matrix === "A");
        expect(data[1]).not.toHaveProperty(`p${a}`);
        expect(data[0][`p${a}`]).toBe(10);
        expect(data[0][`e${a}`]).toEqual([5, 5]);
    });
    it("has no error bar when the interval is missing", () => {
        const picks = buildSeries([row("A", 2019, 10, 10, { ciMin: null })]);
        expect(chartData(picks)[0]).not.toHaveProperty("e0");
    });
});

describe("slugOf", () => {
    it("makes a file name part", () => {
        expect(slugOf("Salmonella spp.")).toBe("salmonella-spp");
        expect(slugOf("Escherichia coli (ESBL)")).toBe("escherichia-coli-esbl");
        expect(slugOf("***")).toBe("chart");
    });
});
