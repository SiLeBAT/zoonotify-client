import { ResistanceRow } from "../../rows";
import {
    buildCombinations,
    chartData,
    DEFAULT_HIGHLIGHTS,
    MAX_HIGHLIGHTS,
    resolveCombination,
    resolveHighlights,
    toggleHighlight,
    trendsOf,
} from "../series";

let n = 0;
const row = (
    substance: string,
    year: number,
    tested: number | null,
    rate: number | null,
    matrix = "Caecum",
    species?: string
): ResistanceRow => ({
    id: `r${n++}`,
    year,
    dims: {
        sampleOrigin: { en: "Chicken", label: "Huhn" },
        matrix: { en: matrix, label: `${matrix} de` },
        ...(species ? { species: { en: species, label: species } } : {}),
    },
    substance,
    rate,
    tested,
    resistant: 1,
    ciMin: 1,
    ciMax: 9,
});

describe("buildCombinations", () => {
    it("sums N over years (the largest tested count per year) and sorts by N", () => {
        const list = buildCombinations(
            [
                row("AMP", 2019, 100, 5),
                row("CHL", 2019, 90, 5),
                row("AMP", 2020, 50, 5),
                row("AMP", 2020, 30, 5, "Liver"),
                row("AMP", 2021, 30, 5, "Liver"),
            ],
            false
        );
        expect(list.map((c) => [c.label, c.n])).toEqual([
            ["Huhn · Caecum de", 150],
            ["Huhn · Liver de", 60],
        ]);
    });

    it("disables a combination with fewer than two years at N of 10 or more", () => {
        const list = buildCombinations(
            [
                row("AMP", 2019, 100, 5),
                row("AMP", 2020, 9, 5),
                row("AMP", 2019, 100, 5, "Liver"),
                row("AMP", 2020, 10, 5, "Liver"),
            ],
            false
        );
        expect(list.map((c) => [c.combination.matrix, c.enabled])).toEqual([
            ["Liver", true],
            ["Caecum", false],
        ]);
    });

    it("keeps the species in the combination only where the organism has them", () => {
        const rows = [
            row("AMP", 2019, 20, 5, "Caecum", "C. jejuni"),
            row("AMP", 2019, 20, 5, "Caecum", "C. coli"),
        ];
        const withSpecies = buildCombinations(rows, true);
        expect(withSpecies.map((c) => c.key)).toEqual([
            "C. coli~-~Chicken~-~-~Caecum",
            "C. jejuni~-~Chicken~-~-~Caecum",
        ]);
        expect(buildCombinations(rows, false)).toHaveLength(1);
    });
});

describe("trendsOf", () => {
    const rows = [
        row("AMP", 2019, 100, 10),
        row("AMP", 2020, 100, 30),
        row("CHL", 2019, 100, 50),
        row("CHL", 2020, 100, 70),
        row("ERY", 2019, 100, 90), // one year only: no trend
        row("TET", 2019, 100, 20),
        row("TET", 2020, 5, 99), // below N 10: not plotted, TET has one year left
    ];
    const key = buildCombinations(rows, false)[0].key;

    it("draws only substances with two or more plotted years, highest mean rate first", () => {
        const trends = trendsOf(rows, key, false);
        expect(trends.map((t) => t.code)).toEqual(["CHL", "AMP"]);
        expect(trends[1].points.map((p) => [p.year, p.rate])).toEqual([
            [2019, 10],
            [2020, 30],
        ]);
    });

    it("ignores rows of other combinations", () => {
        expect(
            trendsOf(
                [...rows, row("AMP", 2021, 100, 99, "Liver")],
                key,
                false
            )[1].points
        ).toHaveLength(2);
    });
});

describe("picks", () => {
    const rows = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"].flatMap(
        (code, i) => [
            row(code, 2019, 100, 100 - i),
            row(code, 2020, 100, 100 - i),
        ]
    );
    const combos = buildCombinations(rows, false);
    const trends = trendsOf(rows, combos[0].key, false);

    it("selects the requested combination when it is enabled, else the largest enabled one", () => {
        expect(resolveCombination([combos[0].combination], combos)).toBe(
            combos[0]
        );
        expect(
            resolveCombination(
                [{ ...combos[0].combination, matrix: "Nope" }],
                combos
            )
        ).toBe(combos[0]);
        expect(resolveCombination([], [{ ...combos[0], enabled: false }])).toBe(
            undefined
        );
    });

    it("highlights the top three when the URL names none, else the named ones up to eight", () => {
        expect(resolveHighlights([], trends)).toEqual(["A", "B", "C"]);
        expect(DEFAULT_HIGHLIGHTS).toBe(3);
        expect(resolveHighlights(["F", "Z", "B"], trends)).toEqual(["F", "B"]);
        expect(
            resolveHighlights(
                ["A", "B", "C", "D", "E", "F", "G", "H", "I"],
                trends
            )
        ).toHaveLength(MAX_HIGHLIGHTS);
    });

    it("toggles, refuses a ninth and an empty list", () => {
        expect(toggleHighlight(["A", "B"], "C")).toEqual({
            kind: "changed",
            picks: ["A", "B", "C"],
        });
        expect(toggleHighlight(["A", "B"], "A")).toEqual({
            kind: "changed",
            picks: ["B"],
        });
        expect(toggleHighlight(["A"], "A")).toEqual({ kind: "last" });
        expect(
            toggleHighlight(["A", "B", "C", "D", "E", "F", "G", "H"], "I")
        ).toEqual({ kind: "cap" });
    });

    it("chartData has one row per year with a key per drawn substance", () => {
        const data = chartData(trends.slice(0, 2));
        expect(data).toEqual([
            { year: 2019, s0: 100, s1: 99 },
            { year: 2020, s0: 100, s1: 99 },
        ]);
    });
});
