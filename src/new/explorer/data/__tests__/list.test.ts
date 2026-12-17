import { cmsGet } from "../cms";
import { cmsGetList, TruncatedError } from "../list";

jest.mock("../cms", () => ({
    ...jest.requireActual("../cms"),
    cmsGet: jest.fn(),
}));
const get = cmsGet as jest.Mock;

describe("cmsGetList", () => {
    it("returns the rows when the CMS sent all of them", async () => {
        get.mockResolvedValue({
            data: [{ a: 1 }, { a: 2 }],
            meta: { pagination: { total: 2 } },
        });
        await expect(cmsGetList("things")).resolves.toEqual([
            { a: 1 },
            { a: 2 },
        ]);
    });

    it("throws when the CMS holds more rows than one page carried", async () => {
        get.mockResolvedValue({
            data: [{ a: 1 }],
            meta: { pagination: { total: 8001 } },
        });
        await expect(cmsGetList("things")).rejects.toBeInstanceOf(
            TruncatedError
        );
    });

    it("accepts an answer without pagination info", async () => {
        get.mockResolvedValue({ data: [{ a: 1 }] });
        await expect(cmsGetList("things")).resolves.toHaveLength(1);
    });
});
