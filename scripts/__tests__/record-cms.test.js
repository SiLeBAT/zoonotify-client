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
    clearResistanceCaches,
    loadResistanceOrganisms,
    loadResistanceSlice,
    RESISTANCE_LOOKUPS,
} = require("../../src/new/explorer/datasets/resistance/loader");
const record = require("../record-cms");

const sent = () =>
    cmsGet.mock.calls.map(([path, params]) => ({ path, params }));
const without = (calls, path) => calls.filter((c) => c.path !== path);

beforeEach(() => {
    cmsGet.mockReset();
    cmsGet.mockResolvedValue({ data: [] });
    clearVocabularyCache();
    clearPrevalenceCaches();
    clearResistanceCaches();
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
