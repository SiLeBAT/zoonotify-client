jest.mock("../../explorer/data/cms", () => ({
    ...jest.requireActual("../../explorer/data/cms"),
    cmsGet: jest.fn(),
}));
import { cmsGet } from "../../explorer/data/cms";
import { FILTER_KEYS, TOKENS } from "../tokens";
import {
    clearEvaluationCaches,
    loadEvaluations,
    loadHowTo,
    toEvaluations,
} from "../loader";

const get = cmsGet as unknown as jest.Mock;
const item = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
    documentId: "abc",
    title: "T",
    description: "D",
    division: "tiere",
    microorganism: "MRSA",
    category: "HUHN",
    productionType: "MASTHAEHNCHEN",
    matrix: "KOT_STAUB",
    diagramType: "MDR",
    diagram: { url: "/uploads/a.png" },
    csv_data: { url: "/uploads/a.csv" },
    ...over,
});

beforeEach(() => {
    get.mockReset();
    clearEvaluationCaches();
});

test("keeps complete entries, uppercases codes and makes media urls absolute", () => {
    const [row] = toEvaluations([item()]);
    expect(row.division).toBe("TIERE");
    expect(row.chartPath).toMatch(/\/uploads\/a\.png$/);
    expect(row.dataPath).toMatch(/\/uploads\/a\.csv$/);
});

test.each([
    ["title", { title: " " }],
    ["description", { description: null }],
    ["category", { category: "" }],
    ["diagram", { diagram: null }],
    ["csv", { csv_data: { url: "" } }],
])("drops an entry without %s", (_name, over) => {
    expect(toEvaluations([item(over)])).toEqual([]);
});

test("one request per language, cached; a truncated page is an error", async () => {
    get.mockResolvedValue({
        data: [item()],
        meta: { pagination: { total: 1 } },
    });
    await loadEvaluations("de");
    await loadEvaluations("de");
    expect(get).toHaveBeenCalledTimes(1);
    expect(get.mock.calls[0][0]).toBe("evaluations");
    clearEvaluationCaches();
    get.mockResolvedValue({
        data: [item()],
        meta: { pagination: { total: 5 } },
    });
    await expect(loadEvaluations("en")).rejects.toThrow();
});

test("how to: text, and null for 404 or a null entry", async () => {
    get.mockResolvedValueOnce({ data: { content: " Hi " } });
    expect(await loadHowTo("de")).toBe("Hi");
    get.mockResolvedValueOnce({ data: null });
    expect(await loadHowTo("en")).toBeNull();
    clearEvaluationCaches();
    get.mockRejectedValueOnce({ status: 404 });
    expect(await loadHowTo("en")).toBeNull();
});

test.each(["de", "en"])(
    "every coded value of the recorded %s evaluations is in the filter lists",
    (language) => {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const recorded = require(`../../../../e2e/new/recorded/evaluations-${language}.json`);
        const rows = toEvaluations(recorded.data);
        expect(rows.length).toBeGreaterThan(50);
        for (const key of FILTER_KEYS)
            for (const row of rows) expect(TOKENS[key]).toContain(row[key]);
    }
);
