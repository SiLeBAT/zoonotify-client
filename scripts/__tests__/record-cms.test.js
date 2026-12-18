/**
 * The recording script and the explorer's loaders must ask for the same things, or the recorded
 * answers would not match what the app requests in CI. This runs the REAL loaders against a
 * fake `cmsGet` and compares each request with what scripts/record-cms.js would record.
 */
jest.mock("../../src/new/explorer/data/cms", () => ({
    ...jest.requireActual("../../src/new/explorer/data/cms"),
    cmsGet: jest.fn(),
}));

const { cmsGet } = require("../../src/new/explorer/data/cms");
const {
    clearVocabularyCache,
    loadVocabulary,
} = require("../../src/new/explorer/data/vocabulary");
const {
    clearPrevalenceCaches,
    loadPrevalenceOrganisms,
    loadPrevalenceSlice,
    PREVALENCE_LOOKUPS,
} = require("../../src/new/explorer/datasets/prevalence/loader");
const {
    clearTypingCaches,
    loadTypingOrganisms,
    loadTypingSlice,
    TYPING_LOOKUPS,
} = require("../../src/new/explorer/datasets/typing/loader");
const {
    clearHelpCaches,
    loadHelpText,
    loadInformations,
} = require("../../src/new/explorer/help/loadHelp");
const {
    clearResistanceCaches,
    loadResistanceOrganisms,
    loadResistanceSlice,
    RESISTANCE_LOOKUPS,
} = require("../../src/new/explorer/datasets/resistance/loader");
const {
    clearMultiCache,
    loadMultiSlice,
} = require("../../src/new/explorer/datasets/resistance/multi/loader");
const {
    clearEvaluationCaches,
    evaluationsParams,
    loadEvaluations,
    loadHowTo,
} = require("../../src/new/evaluations/loader");
const record = require("../record-cms");

const sent = () =>
    cmsGet.mock.calls.map(([path, params]) => ({ path, params }));
const without = (calls, path) => calls.filter((c) => c.path !== path);

beforeEach(() => {
    cmsGet.mockReset();
    cmsGet.mockResolvedValue({ data: [] });
    clearVocabularyCache();
    clearPrevalenceCaches();
    clearTypingCaches();
    clearResistanceCaches();
    clearMultiCache();
});

test("lookups are requested as the script records them", async () => {
    await loadVocabulary(PREVALENCE_LOOKUPS);
    const calls = sent();
    for (const language of record.LANGUAGES)
        for (const endpoint of Object.values(record.LOOKUPS))
            expect(calls).toContainEqual(
                record.lookupRequest(endpoint, language)
            );
    expect(calls).toHaveLength(
        record.LANGUAGES.length * Object.keys(record.LOOKUPS).length
    );
});

test("the organism chips are requested as the script records them", async () => {
    await loadPrevalenceOrganisms("de");
    expect(sent()).toContainEqual(record.organismsRequest("de"));
});

test("a slice is requested as the script records it", async () => {
    await loadPrevalenceSlice(
        { documentId: "abc", en: "X", label: "X", count: 1 },
        "en"
    );
    expect(without(sent(), "microorganisms")).toContainEqual(
        record.sliceRequest("abc", "en")
    );
});

test("the typing lookups are the ones the script records", () => {
    expect(Object.values(TYPING_LOOKUPS).sort()).toEqual(
        Object.values(record.LOOKUPS).sort()
    );
});

test("the typing organism chips are requested as the script records them", async () => {
    await loadTypingOrganisms("de");
    expect(sent()).toContainEqual(record.typingOrganismsRequest("de"));
});

test.each(record.TYPING_ORGANISMS)(
    "the typing slice of %s is requested as the script records it",
    async (en) => {
        await loadTypingSlice(
            { documentId: "abc", en, label: en, count: 1 },
            "en"
        );
        expect(without(sent(), "microorganisms")).toContainEqual(
            record.typingSliceRequest("abc", en, "en")
        );
    }
);
test("the filter info texts are requested as the script records them", async () => {
    clearHelpCaches();
    await loadInformations("de");
    expect(sent()).toEqual([record.informationsRequest("de")]);
});

test("the help texts are requested as the script records them", async () => {
    clearHelpCaches();
    cmsGet.mockResolvedValue({ data: {} });
    await loadHelpText("resistance", "trend", "en");
    await loadHelpText("prevalence", "chart", "en");
    const calls = sent();
    for (const endpoint of record.HELP_SINGLES)
        expect(calls).toContainEqual(record.helpRequest(endpoint, "en"));
    expect(calls).toHaveLength(record.HELP_SINGLES.length);
});

test("the resistance lookups (with species) are requested as the script records them", async () => {
    await loadVocabulary(RESISTANCE_LOOKUPS);
    const calls = sent();
    for (const language of record.LANGUAGES)
        for (const endpoint of Object.values(record.RESISTANCE_LOOKUPS))
            expect(calls).toContainEqual(
                record.lookupRequest(endpoint, language)
            );
    expect(calls).toHaveLength(
        record.LANGUAGES.length * Object.keys(record.RESISTANCE_LOOKUPS).length
    );
});

test("the resistance chip counts are requested as the script records them", async () => {
    cmsGet.mockImplementation(async (path) =>
        path === "microorganisms"
            ? { data: [{ documentId: "abc", name: "X" }] }
            : { data: [] }
    );
    await loadResistanceOrganisms("de");
    expect(sent()).toContainEqual(record.resistanceCountRequest("abc"));
});

test("a resistance slice is requested as the script records it", async () => {
    await loadResistanceSlice(
        { documentId: "abc", en: "X", label: "X", count: 1 },
        "en"
    );
    expect(without(sent(), "microorganisms")).toContainEqual(
        record.resistanceSliceRequest("abc", "en")
    );
});

test("a multi-resistance slice is requested as the script records it", async () => {
    await loadMultiSlice(
        { documentId: "abc", en: "X", label: "X", count: 1 },
        "en"
    );
    expect(without(sent(), "microorganisms")).toContainEqual(
        record.multiSliceRequest("abc", "en")
    );
});

describe("home page", () => {
    const { countRequest, yearRequest } = require("../../src/new/home/counts");

    test("the tile queries are recorded as the app sends them", () => {
        for (const collection of record.HOME_COLLECTIONS) {
            expect(record.homeCountRequest(collection)).toEqual(
                countRequest(collection)
            );
            for (const direction of ["asc", "desc"])
                expect(record.homeYearRequest(collection, direction)).toEqual(
                    yearRequest(collection, direction)
                );
        }
    });

    test("the example count queries are recorded as the app sends them", () => {
        const {
            exampleCountRequest,
        } = require("../../src/new/home/exampleCount");
        expect(record.HOME_EXAMPLES.length).toBeGreaterThan(0);
        for (const example of record.HOME_EXAMPLES)
            expect(record.homeExampleRequest(example.url)).toEqual(
                exampleCountRequest(example.url)
            );
    });

    test("the Link Finder asks for the pages the script records", async () => {
        const { cmsOfficialNames } = require("../../src/app/link_finder");
        const urls = [];
        const fetchFn = async (url) => {
            urls.push(url);
            return {
                ok: true,
                json: async () => ({
                    data: [],
                    meta: { pagination: { pageCount: 1 } },
                }),
            };
        };
        await cmsOfficialNames("https://cms/api", fetchFn)();
        const asked = (request) =>
            `https://cms/api/${request.path}?${request.params
                .map(
                    ([k, v]) =>
                        `${encodeURIComponent(k)}=${encodeURIComponent(v)}`
                )
                .join("&")}`;
        const recorded = [
            ...record.FINDER_VALUE_COLLECTIONS.flatMap((c) =>
                record.LANGUAGES.map((l) => record.finderValueRequest(c, l, 1))
            ),
            record.finderAntibioticsRequest(1),
            record.finderTablesRequest(1),
        ].map(asked);
        // URLSearchParams writes "[" as %5B and " " as "+": compare after normalising.
        const norm = (u) => decodeURIComponent(u.replace(/\+/g, "%20"));
        expect(urls.map(norm).sort()).toEqual(recorded.map(norm).sort());
    });
});

test("the evaluations and their how-to are requested as the script records them", async () => {
    clearEvaluationCaches();
    cmsGet.mockResolvedValueOnce({ data: [] });
    cmsGet.mockResolvedValueOnce({ data: { content: "x" } });
    await loadEvaluations("de");
    await loadHowTo("en");
    expect(sent()).toEqual([
        { path: "evaluations", params: evaluationsParams("de") },
        record.helpRequest("evaluation-information", "en"),
    ]);
    expect(evaluationsParams("de")).toEqual(
        record.evaluationsRequest("de").params
    );
});
