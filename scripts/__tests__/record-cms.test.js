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
    clearHelpCaches,
    loadHelpText,
    loadInformations,
} = require("../../src/new/explorer/help/loadHelp");
const record = require("../record-cms");

const sent = () =>
    cmsGet.mock.calls.map(([path, params]) => ({ path, params }));
const without = (calls, path) => calls.filter((c) => c.path !== path);

beforeEach(() => {
    cmsGet.mockReset();
    cmsGet.mockResolvedValue({ data: [] });
    clearVocabularyCache();
    clearPrevalenceCaches();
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
