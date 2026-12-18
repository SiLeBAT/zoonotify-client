jest.mock("../../explorer/data/cms", () => ({
    ...jest.requireActual("../../explorer/data/cms"),
    cmsGet: jest.fn(),
}));

import { cmsGet } from "../../explorer/data/cms";
import { exampleCountRequest, loadExampleCount } from "../exampleCount";

const get = cmsGet as jest.Mock;
beforeEach(() => get.mockReset());

test("a prevalence example counts rows of its organism and filters, several values with $in", () => {
    const request = exampleCountRequest(
        "/explore/prevalence/chart?microorganism=Salmonella%20spp.&superCategorySampleOrigin=Pig&matrixGroup=Meat&matrixGroup=Fish"
    );
    expect(request.path).toBe("prevalences");
    expect(request.params).toEqual([
        ["locale", "en"],
        ["fields[0]", "samplingYear"],
        ["pagination[pageSize]", "1"],
        ["filters[microorganism][name][$in][0]", "Salmonella spp."],
        ["filters[superCategorySampleOrigin][name][$in][0]", "Pig"],
        ["filters[matrixGroup][name][$in][0]", "Meat"],
        ["filters[matrixGroup][name][$in][1]", "Fish"],
    ]);
});

test("a resistance example reads resistances, with the year range and the species relation", () => {
    const request = exampleCountRequest(
        "/explore/resistance/substances?microorganism=E.%20coli&species=C.%20jejuni&yearFrom=2012&yearTo=2023&year=2023&substance=AMP"
    );
    expect(request.path).toBe("resistances");
    expect(request.params).toEqual(
        expect.arrayContaining([
            ["filters[specie][name][$in][0]", "C. jejuni"],
            ["filters[samplingYear][$gte]", "2012"],
            ["filters[samplingYear][$lte]", "2023"],
        ])
    );
});

test("the count is the answer's total, 0 included", async () => {
    get.mockResolvedValue({ data: [], meta: { pagination: { total: 0 } } });
    expect(
        await loadExampleCount("/explore/prevalence/chart?microorganism=X")
    ).toBe(0);
    get.mockResolvedValue({ data: [{}], meta: { pagination: { total: 42 } } });
    expect(
        await loadExampleCount("/explore/prevalence/chart?microorganism=X")
    ).toBe(42);
});

test("a failed query rejects, an answer without a total too", async () => {
    get.mockRejectedValue(new Error("boom"));
    await expect(
        loadExampleCount("/explore/prevalence/chart?microorganism=X")
    ).rejects.toThrow();
    get.mockResolvedValue({ data: [] });
    await expect(
        loadExampleCount("/explore/prevalence/chart?microorganism=X")
    ).rejects.toThrow();
});
