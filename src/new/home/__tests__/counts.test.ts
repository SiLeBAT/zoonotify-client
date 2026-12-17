jest.mock("../../explorer/data/cms", () => ({
    ...jest.requireActual("../../explorer/data/cms"),
    cmsGet: jest.fn(),
}));

import { cmsGet } from "../../explorer/data/cms";
import {
    countRequest,
    loadDatasetFacts,
    yearRequest,
    DATASET_COLLECTIONS,
} from "../counts";

const get = cmsGet as jest.Mock;
const page = (total: number, year?: number): object => ({
    data: year === undefined ? [] : [{ samplingYear: year }],
    meta: { pagination: { total } },
});

beforeEach(() => get.mockReset());

test("a count-only query asks for one row and reads the total", async () => {
    expect(countRequest("prevalences")).toEqual({
        path: "prevalences",
        params: expect.arrayContaining([
            ["pagination[pageSize]", "1"],
            ["locale", "en"],
        ]),
    });
    expect(countRequest("prevalences").params.some(([k]) => k === "sort")).toBe(
        false
    );
});

test("the year queries sort by year, one row, ascending and descending", () => {
    expect(yearRequest("prevalences", "asc").params).toEqual(
        expect.arrayContaining([
            ["sort", "samplingYear:asc"],
            ["pagination[pageSize]", "1"],
        ])
    );
    expect(yearRequest("prevalences", "desc").params).toContainEqual([
        "sort",
        "samplingYear:desc",
    ]);
});

test("facts hold count and year range", async () => {
    get.mockImplementation(async (_path: string, params: string[][]) => {
        const sort = params.find(([k]) => k === "sort")?.[1];
        if (sort === "samplingYear:asc") return page(1234, 2009);
        if (sort === "samplingYear:desc") return page(1234, 2023);
        return page(1234, 2020);
    });
    await expect(loadDatasetFacts("prevalence")).resolves.toEqual({
        count: 1234,
        yearFrom: 2009,
        yearTo: 2023,
    });
    expect(get.mock.calls.every(([p]) => p === "prevalences")).toBe(true);
});

test("each fact fails on its own: a failed query drops only its numbers", async () => {
    get.mockImplementation(async (_path: string, params: string[][]) => {
        if (params.some(([k]) => k === "sort")) throw new Error("boom");
        return page(77, 2020);
    });
    await expect(loadDatasetFacts("resistance")).resolves.toEqual({
        count: 77,
    });
});

test("a missing total or an empty dataset gives no numbers", async () => {
    get.mockResolvedValue({ data: [] });
    await expect(loadDatasetFacts("typing")).resolves.toEqual({});
    get.mockResolvedValue(page(0));
    await expect(loadDatasetFacts("typing")).resolves.toEqual({});
});

test("the three datasets map to their CMS collections", () => {
    expect(DATASET_COLLECTIONS).toEqual({
        prevalence: "prevalences",
        resistance: "resistances",
        typing: "typing-results",
    });
});
