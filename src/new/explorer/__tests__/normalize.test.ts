import { normalizeState } from "../normalize";
import { Combination, emptyExplorerState } from "../urlState";
import { SliceRow } from "../model";

const vocabulary = {
    sampleOrigin: [
        { documentId: "a", en: "Cattle", de: "Rind" },
        { documentId: "b", en: "Pig", de: "Schwein" },
    ],
};
const rows: SliceRow[] = [
    { year: 2010, dims: { sampleOrigin: { en: "Cattle", label: "Rind" } } },
];

describe("normalizeState", () => {
    it("rewrites a German name to the English one without calling it dropped", () => {
        const s = emptyExplorerState("prevalence", "table");
        s.filters.sampleOrigin = ["Rind"];
        const out = normalizeState(s, vocabulary, rows);
        expect(out.state.filters.sampleOrigin).toEqual(["Cattle"]);
        expect(out.dropped).toEqual([]);
    });

    it("drops names the vocabulary does not know and names without rows, both reported", () => {
        const s = emptyExplorerState("prevalence", "table");
        s.filters.sampleOrigin = ["Unicorn", "Pig", "Cattle"];
        const out = normalizeState(s, vocabulary, rows);
        expect(out.state.filters.sampleOrigin).toEqual(["Cattle"]);
        expect(out.dropped).toEqual([
            { key: "sampleOrigin", value: "Unicorn" },
            { key: "sampleOrigin", value: "Pig" },
        ]);
    });

    it("only resolves while the rows are not there yet", () => {
        const s = emptyExplorerState("prevalence", "table");
        s.filters.sampleOrigin = ["Pig"];
        expect(
            normalizeState(s, vocabulary, null).state.filters.sampleOrigin
        ).toEqual(["Pig"]);
    });

    it("returns the same object when nothing changes", () => {
        const s = emptyExplorerState("prevalence", "table");
        s.filters.sampleOrigin = ["Cattle"];
        expect(normalizeState(s, vocabulary, rows).state).toBe(s);
    });

    describe("picks over the cap of 8", () => {
        const origins = {
            sampleOrigin: Array.from({ length: 11 }, (_, i) => ({
                documentId: `o${i + 1}`,
                en: `Origin ${i + 1}`,
                de: `Herkunft ${i + 1}`,
            })),
        };
        const combination = (n: number): Combination => ({
            superCategorySampleOrigin: "",
            sampleOrigin: `Origin ${n}`,
            samplingStage: "",
            matrixGroup: "",
            matrix: "",
        });
        const many = <T>(make: (n: number) => T, count = 11): T[] =>
            Array.from({ length: count }, (_, i) => make(i + 1));

        it("keeps the first 8 combinations of a capped view and reports the rest", () => {
            const s = emptyExplorerState("resistance", "substances");
            s.combinations = many(combination);
            const out = normalizeState(s, origins, null);
            expect(out.state.combinations).toEqual(s.combinations.slice(0, 8));
            expect(out.dropped.map((d) => d.key)).toEqual([
                "combination",
                "combination",
                "combination",
            ]);
            expect(out.dropped[0].value).toContain("Origin 9");
        });

        it("caps the Prevalence chart's picks too", () => {
            const s = emptyExplorerState("prevalence", "chart");
            s.combinations = many(combination, 9);
            const out = normalizeState(s, origins, null);
            expect(out.state.combinations).toHaveLength(8);
            expect(out.dropped).toHaveLength(1);
        });

        it("caps the Trend's substances", () => {
            const s = emptyExplorerState("resistance", "trend");
            s.substances = many((n) => `S${n}`, 10);
            const out = normalizeState(s, origins, null);
            expect(out.state.substances).toEqual(s.substances.slice(0, 8));
            expect(out.dropped).toEqual([
                { key: "substance", value: "S9", capped: true },
                { key: "substance", value: "S10", capped: true },
            ]);
        });

        it("leaves stacked-bar views uncapped and exactly 8 alone", () => {
            const multi = emptyExplorerState("resistance", "multi-resistance");
            multi.combinations = many(combination);
            expect(normalizeState(multi, origins, null).state).toBe(multi);
            const eight = emptyExplorerState("resistance", "substances");
            eight.combinations = many(combination, 8);
            expect(normalizeState(eight, origins, null).state).toBe(eight);
        });
    });
});
