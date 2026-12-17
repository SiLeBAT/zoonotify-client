import { cmsGet } from "../../../data/cms";
import { clearVocabularyCache } from "../../../data/vocabulary";
import {
    clearTypingCaches,
    loadTypingOrganisms,
    loadTypingSlice,
} from "../loader";

jest.mock("../../../data/cms", () => ({
    ...jest.requireActual("../../../data/cms"),
    cmsGet: jest.fn(),
}));
const get = cmsGet as jest.Mock;

const names: Record<string, Record<string, string>> = {
    microorganisms: { m1: "Salmonella spp.", m2: "MRSA (long)" },
    "sample-origins": { o1: "Broilers" },
};

const item = (
    year: number,
    subtype: string,
    inSub: number,
    n: number
): object => ({
    documentId: `${year}${subtype}`,
    samplingYear: year,
    numberOfIsolates: n,
    numberOfIsolatesInSubgroup: inSub,
    typingSubgroup: { documentId: "s", name: subtype },
    sampleOrigin: { documentId: "o1", name: "Broilers" },
});

beforeEach(() => {
    get.mockReset();
    clearVocabularyCache();
    clearTypingCaches();
    get.mockImplementation(async (path: string, p: [string, string][]) => {
        if (path !== "typing-results")
            return {
                data: Object.entries(names[path] ?? {}).map(([id, name]) => ({
                    documentId: id,
                    name,
                })),
            };
        const q = Object.fromEntries(p);
        if ("filters[microorganism][documentId][$eq]" in q)
            return {
                data: [item(2022, "S. Enteritidis", 6, 12)],
                meta: { pagination: { total: 1 } },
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
                { microorganism: { documentId: "m2", name: "MRSA (long)" } },
            ],
        };
    });
});

test("the organism chips come from the data, most rows first, with the English name as key", async () => {
    const options = await loadTypingOrganisms("de");
    expect(options.map((o) => [o.en, o.count])).toEqual([
        ["Salmonella spp.", 2],
        ["MRSA (long)", 1],
    ]);
});

test("a slice is one request with only the fields it uses", async () => {
    const slice = await loadTypingSlice(
        {
            documentId: "m1",
            en: "Salmonella spp.",
            label: "Salmonella spp.",
            count: 2,
        },
        "en"
    );
    const calls = get.mock.calls.filter(([p]) => p === "typing-results");
    expect(calls).toHaveLength(1);
    const q = Object.fromEntries(calls[0][1] as [string, string][]);
    expect(q["fields[1]"]).toBe("numberOfIsolates");
    expect(q["populate[typingSubgroup][fields][0]"]).toBe("name");
    expect(q["filters[typing][name][$in][0]"]).toBeUndefined();
    expect(slice.rows).toHaveLength(1);
    expect(slice.rows[0]).toMatchObject({
        year: 2022,
        subtype: "S. Enteritidis",
        isolates: 12,
        inSubtype: 6,
    });
    expect(slice.rows[0].dims.sampleOrigin).toEqual({
        en: "Broilers",
        label: "Broilers",
    });
});

test("MRSA is charted by clonal group only: both locales' method names are sent", async () => {
    await loadTypingSlice(
        {
            documentId: "m2",
            en: "Methicillin-resistant Staphylococcus aureus (MRSA)",
            label: "MRSA",
            count: 1,
        },
        "de"
    );
    const q = Object.fromEntries(
        get.mock.calls.find(([p]) => p === "typing-results")[1] as [
            string,
            string
        ][]
    );
    expect(q["filters[typing][name][$in][0]"]).toBe("MRSA Clonal Complex");
    expect(q["filters[typing][name][$in][1]"]).toBe("MRSA klonale Gruppe");
});

test("a slice is loaded once per organism and language", async () => {
    const organism = {
        documentId: "m1",
        en: "Salmonella spp.",
        label: "S",
        count: 1,
    };
    await loadTypingSlice(organism, "en");
    await loadTypingSlice(organism, "en");
    await loadTypingSlice(organism, "de");
    expect(get.mock.calls.filter(([p]) => p === "typing-results")).toHaveLength(
        2
    );
});
