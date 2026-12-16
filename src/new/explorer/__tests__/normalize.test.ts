import { normalizeState } from "../normalize";
import { emptyExplorerState } from "../urlState";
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
});
