import { cmsGet } from "../../../data/cms";
import { clearVocabularyCache } from "../../../data/vocabulary";
import {
    clearResistanceCaches,
    loadResistanceOrganisms,
    loadResistanceSlice,
} from "../loader";

jest.mock("../../../data/cms", () => ({
    ...jest.requireActual("../../../data/cms"),
    cmsGet: jest.fn(),
}));
const get = cmsGet as jest.Mock;

const NAMES: Record<string, Record<string, [string, string][]>> = {
    microorganisms: {
        en: [
            ["m1", "Salmonella spp."],
            ["m2", "Campylobacter spp."],
            ["m3", "Listeria monocytogenes"],
        ],
        de: [
            ["m1", "Salmonella spp."],
            ["m2", "Campylobacter spp."],
            ["m3", "Listeria monocytogenes"],
        ],
    },
    species: { en: [["s1", "C. jejuni"]], de: [["s1", "C. jejuni"]] },
    matrices: {
        en: [["x1", "Fresh meat"]],
        de: [["x1", "Frischfleisch"]],
    },
};

const params = (call: unknown[]): Record<string, string> =>
    Object.fromEntries(call[1] as [string, string][]);

beforeEach(() => {
    get.mockReset();
    clearVocabularyCache();
    clearResistanceCaches();
    get.mockImplementation(async (path: string, p: [string, string][]) => {
        const q = Object.fromEntries(p);
        if (path !== "resistances")
            return {
                data: (NAMES[path]?.[q.locale] ?? []).map(
                    ([documentId, name]) => ({
                        documentId,
                        name,
                    })
                ),
            };
        const id = q["filters[microorganism][documentId][$eq]"];
        if (q["pagination[pageSize]"] === "1")
            return {
                data: [],
                meta: {
                    pagination: { total: { m1: 5, m2: 3, m3: 0 }[id] ?? 0 },
                },
            };
        return {
            data: [
                {
                    documentId: "r1",
                    samplingYear: 2010,
                    resistenzrate: 12.5,
                    anzahlGetesteterIsolate: 8,
                    anzahlResistenterIsolate: 1,
                    minKonfidenzintervall: 1,
                    maxKonfidenzintervall: 40,
                    matrix: { documentId: "x1", name: "Frischfleisch" },
                    specie: { documentId: "s1", name: "C. jejuni" },
                    antimicrobialSubstance: { documentId: "a1", name: "CHL" },
                },
            ],
        };
    });
});

describe("loadResistanceOrganisms", () => {
    it("lists only organisms that have resistance rows, most rows first", async () => {
        const list = await loadResistanceOrganisms("de");
        expect(list.map((o) => [o.en, o.count])).toEqual([
            ["Salmonella spp.", 5],
            ["Campylobacter spp.", 3],
        ]);
    });

    it("counts once for both languages", async () => {
        await loadResistanceOrganisms("de");
        const before = get.mock.calls.filter(
            (c) => c[0] === "resistances"
        ).length;
        await loadResistanceOrganisms("en");
        expect(
            get.mock.calls.filter((c) => c[0] === "resistances").length
        ).toBe(before);
    });
});

describe("loadResistanceSlice", () => {
    const organism = {
        documentId: "m2",
        en: "Campylobacter spp.",
        label: "x",
        count: 3,
    };

    it("asks once per organism and language for only the fields it uses", async () => {
        const slice = await loadResistanceSlice(organism, "de");
        const calls = get.mock.calls.filter((c) => c[0] === "resistances");
        expect(calls).toHaveLength(1);
        const q = params(calls[0]);
        expect(q.locale).toBe("de");
        expect(q["filters[microorganism][documentId][$eq]"]).toBe("m2");
        expect(q["populate[antimicrobialSubstance][fields][0]"]).toBe("name");
        expect(q["populate[specie][fields][0]"]).toBe("name");
        expect(q).not.toHaveProperty("populate");
        expect(slice.rows[0]).toMatchObject({
            year: 2010,
            substance: "CHL",
            rate: 12.5,
            tested: 8,
            resistant: 1,
            ciMin: 1,
            ciMax: 40,
        });
        expect(slice.rows[0].dims.matrix).toEqual({
            en: "Fresh meat",
            label: "Frischfleisch",
        });
        expect(slice.rows[0].dims.species?.en).toBe("C. jejuni");
    });

    it("keeps the slice in memory", async () => {
        await loadResistanceSlice(organism, "de");
        const before = get.mock.calls.length;
        await loadResistanceSlice(organism, "de");
        expect(get.mock.calls.length).toBe(before);
    });
});
