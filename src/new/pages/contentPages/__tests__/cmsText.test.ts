import { callApiService } from "../../../../app/shared/infrastructure/api/callApi.service";
import { fetchAmuPage, fetchMicrobialCounts, toPageText } from "../cmsText";

jest.mock("../../../../app/shared/infrastructure/api/callApi.service");
const call = callApiService as jest.Mock;

afterEach(() => call.mockReset());

describe("toPageText", () => {
    it.each([undefined, null, {}, { title: "T", description: "  " }])(
        "is undefined for %p",
        (entry) => expect(toPageText(entry)).toBeUndefined()
    );
    it("keeps title and description", () => {
        expect(toPageText({ title: " T ", description: "D" })).toEqual({
            title: "T",
            description: "D",
        });
    });
});

describe("fetchMicrobialCounts", () => {
    it("asks for the newest entry in the language and returns the first", async () => {
        call.mockResolvedValue({
            status: 200,
            data: {
                data: [
                    { title: "New", description: "A" },
                    { title: "Old", description: "B" },
                ],
            },
        });
        await expect(fetchMicrobialCounts("de")).resolves.toEqual({
            title: "New",
            description: "A",
        });
        const url = call.mock.calls[0][0] as string;
        expect(url).toContain("/microbial-counts?locale=de");
        expect(url).toContain("sort=publishedAt:desc");
    });
    it.each([[{ status: 200, data: { data: [] } }], [{ status: 404 }]])(
        "has no text for %p",
        async (response) => {
            call.mockResolvedValue(response);
            await expect(fetchMicrobialCounts("en")).resolves.toBeUndefined();
        }
    );
    it("has no text when the call throws", async () => {
        call.mockRejectedValue(new Error("down"));
        await expect(fetchMicrobialCounts("en")).resolves.toBeUndefined();
    });
});

describe("fetchAmuPage", () => {
    it("reads the single type", async () => {
        call.mockResolvedValue({
            status: 200,
            data: { data: { title: "AMU", description: "text" } },
        });
        await expect(fetchAmuPage("en")).resolves.toEqual({
            title: "AMU",
            description: "text",
        });
        expect(call.mock.calls[0][0]).toContain("/amu-page?locale=en");
    });
    it("has no text for an unpublished (null) single type", async () => {
        call.mockResolvedValue({ status: 200, data: { data: null } });
        await expect(fetchAmuPage("en")).resolves.toBeUndefined();
    });
});
