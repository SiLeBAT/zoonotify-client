import { CmsError, cmsGet } from "../../data/cms";
import { clearHelpCaches, loadHelpText } from "../loadHelp";

jest.mock("../../data/cms", () => ({
    ...jest.requireActual("../../data/cms"),
    cmsGet: jest.fn(),
}));
const get = cmsGet as jest.Mock;

const answers = (map: Record<string, unknown>): void => {
    get.mockImplementation(async (path: string) => {
        const answer = map[path];
        if (answer instanceof Error) throw answer;
        return { data: answer };
    });
};

beforeEach(() => {
    clearHelpCaches();
    get.mockReset();
});

describe("loadHelpText", () => {
    it("leads with the tooltip, then the information title and description", async () => {
        answers({
            "amr-page": { trendTooltip: "Lead line", multiTooltip: "other" },
            "trend-information": { title: "Reading", description: "Body" },
        });
        expect(await loadHelpText("resistance", "trend", "de")).toEqual({
            lead: "Lead line",
            title: "Reading",
            body: "Body",
        });
        expect(get).toHaveBeenCalledWith("amr-page", [["locale", "de"]]);
    });
    it("reads prevalence-information's content", async () => {
        answers({ "prevalence-information": { content: "Welcome" } });
        expect(await loadHelpText("prevalence", "chart", "en")).toEqual({
            lead: undefined,
            title: undefined,
            body: "Welcome",
        });
    });
    it("treats a 404 and an empty or null entry as no text", async () => {
        answers({
            "typing-information": new CmsError(404, "u"),
        });
        expect(await loadHelpText("typing", "chart", "de")).toEqual({
            lead: undefined,
            title: undefined,
            body: undefined,
        });
        clearHelpCaches();
        answers({ "typing-information": null });
        expect(
            (await loadHelpText("typing", "chart", "de")).body
        ).toBeUndefined();
        clearHelpCaches();
        answers({ "typing-information": { description: "  " } });
        expect(
            (await loadHelpText("typing", "chart", "de")).body
        ).toBeUndefined();
    });
    it("asks for nothing on the Resistance table", async () => {
        expect(await loadHelpText("resistance", "table", "de")).toEqual({});
        expect(get).not.toHaveBeenCalled();
    });
    it("lets other failures through", async () => {
        answers({ "typing-information": new CmsError(500, "u") });
        await expect(loadHelpText("typing", "chart", "de")).rejects.toThrow();
    });
    it("asks once per endpoint and language", async () => {
        answers({ "prevalence-information": { content: "x" } });
        await loadHelpText("prevalence", "chart", "de");
        await loadHelpText("prevalence", "table", "de");
        expect(get).toHaveBeenCalledTimes(1);
    });
});
