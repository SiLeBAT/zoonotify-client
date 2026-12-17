import { callApiService } from "../../../../app/shared/infrastructure/api/callApi.service";
import {
    fetchDataProtection,
    fetchExternalLinks,
    groupExternalLinks,
} from "../cmsLinks";

jest.mock("../../../../app/shared/infrastructure/api/callApi.service");
const call = callApiService as jest.Mock;
afterEach(() => call.mockReset());

describe("groupExternalLinks", () => {
    it("orders: Online tools, Reports, Organisations, Legal regulation", () => {
        const groups = groupExternalLinks([
            { category: "LEGAL_REGULATION", content: "- [a](https://a.de)" },
            { category: "ORGANIZATION_AND_INSTITUTES", content: "- [b](x)" },
            { category: "ONLINE_TOOLS", content: "- [c](x)" },
            { category: "REPORTS", content: "- [d](x)" },
        ]);
        expect(groups.map((g) => g.category)).toEqual([
            "ONLINE_TOOLS",
            "REPORTS",
            "ORGANIZATION_AND_INSTITUTES",
            "LEGAL_REGULATION",
        ]);
    });
    it("hides empty and unknown categories", () => {
        expect(
            groupExternalLinks([
                { category: "REPORTS", content: "  \n" },
                { category: "REPORTS", content: null },
                { category: "OTHER", content: "- [x](y)" },
                { category: null, content: "- [x](y)" },
                { category: "ONLINE_TOOLS", content: "- [t](u)" },
            ])
        ).toEqual([{ category: "ONLINE_TOOLS", content: "- [t](u)" }]);
    });
    it("joins several entries of one category", () => {
        expect(
            groupExternalLinks([
                { category: "REPORTS", content: "- [a](x)\n" },
                { category: "REPORTS", content: "- [b](y)" },
            ])
        ).toEqual([{ category: "REPORTS", content: "- [a](x)\n- [b](y)" }]);
    });
});

describe("fetchExternalLinks", () => {
    it("asks for the language with a page size", async () => {
        call.mockResolvedValue({
            status: 200,
            data: { data: [{ category: "X" }] },
        });
        await expect(fetchExternalLinks("de")).resolves.toEqual([
            { category: "X" },
        ]);
        const url = call.mock.calls[0][0] as string;
        expect(url).toContain("/externallinks?locale=de");
        expect(url).toContain("pagination[pageSize]=100");
    });
    it.each([
        [{ status: 404 }],
        [{ status: 200, data: { data: null } }],
        [{ status: 500, data: { data: [] } }],
    ])("is undefined for %p", async (response) => {
        call.mockResolvedValue(response);
        await expect(fetchExternalLinks("en")).resolves.toBeUndefined();
    });
    it("is undefined when the call throws", async () => {
        call.mockRejectedValue(new Error("down"));
        await expect(fetchExternalLinks("en")).resolves.toBeUndefined();
    });
});

describe("fetchDataProtection", () => {
    it("returns subheading and content", async () => {
        call.mockResolvedValue({
            status: 200,
            data: { data: { subheading: " S ", content: " C " } },
        });
        await expect(fetchDataProtection("en")).resolves.toEqual({
            subheading: "S",
            content: "C",
        });
        expect(call.mock.calls[0][0]).toContain(
            "/data-protection-declaration?locale=en"
        );
    });
    it.each([
        [{ status: 200, data: { data: { content: " " } } }],
        [{ status: 200, data: { data: null } }],
        [{ status: 404 }],
    ])("is undefined for %p", async (response) => {
        call.mockResolvedValue(response);
        await expect(fetchDataProtection("en")).resolves.toBeUndefined();
    });
    it("is undefined when the call throws", async () => {
        call.mockRejectedValue(new Error("down"));
        await expect(fetchDataProtection("en")).resolves.toBeUndefined();
    });
});
