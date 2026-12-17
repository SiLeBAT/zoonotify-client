import { toPrevalenceRow, PrevalenceApiItem } from "../rows";
import { Vocabulary } from "../../../urlState";

const vocab: Vocabulary = {
    microorganism: [
        { documentId: "m1", en: "Salmonella spp.", de: "Salmonella spp." },
    ],
    matrix: [{ documentId: "x1", en: "Fresh meat", de: "Frischfleisch" }],
    sampleOrigin: [{ documentId: "o1", en: "Cattle", de: "Rind" }],
};

const item: PrevalenceApiItem = {
    documentId: "p1",
    samplingYear: 2011,
    numberOfSamples: 398,
    numberOfPositive: 12,
    percentageOfPositive: 3.01,
    ciMin: 1.6,
    ciMax: 5.2,
    microorganism: { documentId: "m1", name: "Salmonella spp." },
    matrix: { documentId: "x1", name: "Frischfleisch" },
    sampleOrigin: { documentId: "o1", name: "Rind" },
    samplingStage: null,
};

describe("toPrevalenceRow", () => {
    it("keeps the German label and takes the English name from the vocabulary", () => {
        const row = toPrevalenceRow(item, vocab);
        expect(row?.dims.matrix).toEqual({
            en: "Fresh meat",
            label: "Frischfleisch",
        });
        expect(row?.dims.sampleOrigin).toEqual({ en: "Cattle", label: "Rind" });
        expect(row?.organism.en).toBe("Salmonella spp.");
    });

    it("leaves a missing relation null and missing numbers null", () => {
        const row = toPrevalenceRow(
            {
                ...item,
                samplingStage: null,
                ciMin: undefined,
                numberOfPositive: null,
            },
            vocab,
            "de"
        );
        expect(row?.dims.samplingStage).toBeNull();
        expect(row?.dims.matrixGroup).toBeNull();
        expect(row?.ciMin).toBeNull();
        expect(row?.positives).toBeNull();
        expect(row?.samples).toBe(398);
    });

    it("skips a row without an organism or a year", () => {
        expect(
            toPrevalenceRow({ ...item, microorganism: null }, vocab)
        ).toBeNull();
        expect(
            toPrevalenceRow({ ...item, samplingYear: NaN }, vocab)
        ).toBeNull();
    });
});
