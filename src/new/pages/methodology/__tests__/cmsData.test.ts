import { callApiService } from "../../../../app/shared/infrastructure/api/callApi.service";
import { fetchCutOffTables, fetchExplanations } from "../cmsData";

jest.mock("../../../../app/shared/infrastructure/api/callApi.service");
const call = callApiService as jest.Mock;

afterEach(() => call.mockReset());

describe("fetchExplanations", () => {
    it("asks for every entry in the language and returns the rows", async () => {
        call.mockResolvedValue({
            status: 200,
            data: {
                data: [
                    { id: 1, title: "T", description: "D", section: "DATEN" },
                ],
            },
        });
        await expect(fetchExplanations("de")).resolves.toHaveLength(1);
        const url = call.mock.calls[0][0] as string;
        expect(url).toContain("/explanations?locale=de");
        expect(url).toContain("pagination[pageSize]=");
    });

    it.each([[{ status: 404 }], [{ status: 200, data: { data: null } }]])(
        "has no entries for %p",
        async (response) => {
            call.mockResolvedValue(response);
            await expect(fetchExplanations("en")).resolves.toEqual([]);
        }
    );

    it("is undefined when the call fails", async () => {
        call.mockRejectedValue(new Error("down"));
        await expect(fetchExplanations("en")).resolves.toBeUndefined();
    });
});

describe("fetchCutOffTables", () => {
    it("loads the tables in the language with their cut-offs and substances, keyed by table_id", async () => {
        call.mockResolvedValue({
            status: 200,
            data: {
                data: [
                    {
                        table_id: "1",
                        title: "A",
                        description: "a",
                        cut_offs: [],
                    },
                    {
                        table_id: "3a",
                        title: "B",
                        description: "b",
                        cut_offs: [],
                    },
                ],
            },
        });
        const tables = await fetchCutOffTables("en");
        expect(Object.keys(tables ?? {})).toEqual(["1", "3a"]);
        const url = call.mock.calls[0][0] as string;
        expect(url).toContain("/resistance-tables?");
        expect(url).toContain("locale=en");
        expect(url).toContain("populate[cut_offs][populate][antibiotic]");
    });

    it("is undefined when the call fails", async () => {
        call.mockResolvedValue({ status: 500 });
        await expect(fetchCutOffTables("en")).resolves.toBeUndefined();
    });
});
