import { cmsGet } from "../../../data/cms";
import { clearVocabularyCache } from "../../../data/vocabulary";
import {
    clearPrevalenceCaches,
    loadPrevalenceOrganisms,
    loadPrevalenceSlice,
} from "../loader";

jest.mock("../../../data/cms", () => ({
    ...jest.requireActual("../../../data/cms"),
    cmsGet: jest.fn(),
}));
const get = cmsGet as jest.Mock;

const lookup = (language: string, endpoint: string): { data: object[] } => ({
    data:
        endpoint === "microorganisms"
            ? [{ documentId: "m1", name: "Salmonella spp." }]
            : endpoint === "matrices"
            ? [
                  {
                      documentId: "x1",
                      name: language === "de" ? "Frischfleisch" : "Fresh meat",
                  },
              ]
            : [],
});

const params = (call: unknown[]): Record<string, string> =>
    Object.fromEntries(call[1] as [string, string][]);

beforeEach(() => {
    get.mockReset();
    clearVocabularyCache();
    clearPrevalenceCaches();
    get.mockImplementation(async (path: string, p: [string, string][]) => {
        const q = Object.fromEntries(p);
        if (path !== "prevalences") return lookup(q.locale, path);
        if ("filters[microorganism][documentId][$eq]" in q)
            return {
                data: [
                    {
                        documentId: "p1",
                        samplingYear: 2010,
                        numberOfSamples: 10,
                        microorganism: {
                            documentId: "m1",
                            name: "Salmonella spp.",
                        },
                        matrix: { documentId: "x1", name: "Frischfleisch" },
                    },
                ],
            };
        return {
            data: [
                {
                    microorganism: {
                        documentId: "m1",
                        name: "Salmonella spp.",
                    },
                },
                {
                    microorganism: {
                        documentId: "m1",
                        name: "Salmonella spp.",
                    },
                },
                { microorganism: null },
            ],
        };
    });
});

describe("loadPrevalenceSlice", () => {
    const organism = {
        documentId: "m1",
        en: "Salmonella spp.",
        label: "Salmonella spp.",
        count: 2,
    };

    it("asks once for one organism, in the language, with only the fields it uses", async () => {
        const slice = await loadPrevalenceSlice(organism, "de");
        const calls = get.mock.calls.filter((c) => c[0] === "prevalences");
        expect(calls).toHaveLength(1);
        const q = params(calls[0]);
        expect(q.locale).toBe("de");
        expect(q["filters[microorganism][documentId][$eq]"]).toBe("m1");
        expect(q["fields[0]"]).toBe("samplingYear");
        expect(q["populate[matrix][fields][0]"]).toBe("name");
        expect(q).not.toHaveProperty("populate");
        expect(slice.rows[0].dims.matrix).toEqual({
            en: "Fresh meat",
            label: "Frischfleisch",
        });
    });

    it("keeps the slice in memory: the second ask makes no request", async () => {
        await loadPrevalenceSlice(organism, "de");
        const before = get.mock.calls.length;
        await loadPrevalenceSlice(organism, "de");
        expect(get.mock.calls.length).toBe(before);
        await loadPrevalenceSlice(organism, "en");
        expect(get.mock.calls.length).toBeGreaterThan(before);
    });
});

describe("loadPrevalenceOrganisms", () => {
    it("lists the organisms found in the data with their row counts, English name paired", async () => {
        const list = await loadPrevalenceOrganisms("de");
        expect(list).toEqual([
            {
                documentId: "m1",
                en: "Salmonella spp.",
                label: "Salmonella spp.",
                count: 2,
            },
        ]);
    });
});
