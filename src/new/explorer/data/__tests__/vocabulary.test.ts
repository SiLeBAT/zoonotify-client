import { pairByDocumentId } from "../vocabulary";

describe("pairByDocumentId", () => {
    it("pairs the languages by documentId, not by position or name", () => {
        const en = [
            { documentId: "a", name: "Cattle" },
            { documentId: "b", name: "Pig" },
        ];
        const de = [
            { documentId: "b", name: "Schwein" },
            { documentId: "a", name: "Rind" },
        ];
        expect(pairByDocumentId(en, de)).toEqual([
            { documentId: "a", en: "Cattle", de: "Rind" },
            { documentId: "b", en: "Pig", de: "Schwein" },
        ]);
    });

    it("falls back to the English name when a value has no German row", () => {
        expect(
            pairByDocumentId([{ documentId: "a", name: "Cattle" }], [])
        ).toEqual([{ documentId: "a", en: "Cattle", de: "Cattle" }]);
    });
});
