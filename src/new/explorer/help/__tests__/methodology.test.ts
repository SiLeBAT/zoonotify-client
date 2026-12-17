import { fetchExplanations } from "../../../pages/methodology/cmsData";
import {
    clearMethodologyCache,
    graphKey,
    loadMethodologyAnchor,
    methodologyTarget,
} from "../methodology";

jest.mock("../../../pages/methodology/cmsData", () => ({
    fetchExplanations: jest.fn(),
}));
const fetchMock = fetchExplanations as jest.Mock;

const entries = [
    { id: 86, section: "GRAPHIKEN", title: "Prävalenzgraph", description: "d" },
    {
        id: 84,
        section: "GRAPHIKEN",
        title: "Trendgraph (Antibiotikaresistenz)",
        description: "d",
    },
    { id: 9, section: "METHODEN", title: "Prävalenzgraph", description: "d" },
];

beforeEach(() => {
    clearMethodologyCache();
    fetchMock.mockReset();
});

describe("loadMethodologyAnchor", () => {
    it("finds the view's graph entry by title, case-insensitively", async () => {
        fetchMock.mockResolvedValue(entries);
        expect(await loadMethodologyAnchor("prevalence", "table", "de")).toBe(
            "sec-86"
        );
        expect(await loadMethodologyAnchor("resistance", "trend", "de")).toBe(
            "sec-84"
        );
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    it("gives nothing for the Resistance table, a missing entry or a failed load", async () => {
        fetchMock.mockResolvedValue(entries);
        expect(
            await loadMethodologyAnchor("resistance", "table", "de")
        ).toBeUndefined();
        expect(
            await loadMethodologyAnchor("typing", "chart", "de")
        ).toBeUndefined();
        clearMethodologyCache();
        fetchMock.mockResolvedValue(undefined);
        expect(
            await loadMethodologyAnchor("prevalence", "chart", "en")
        ).toBeUndefined();
    });
});

describe("methodologyTarget", () => {
    it("is the start page until Methodology is built", () => {
        expect(methodologyTarget([], "x")).toEqual({
            internal: false,
            href: "/",
        });
        expect(methodologyTarget([{ path: "methodology" }], "x")).toEqual({
            internal: true,
            to: { pathname: "/methodology", hash: "#x" },
        });
    });
    it("maps views to graphs", () => {
        expect(graphKey("typing", "table")).toBe("typing");
        expect(graphKey("resistance", "multi-resistance")).toBe("multi");
        expect(graphKey("resistance", "table")).toBeUndefined();
    });
});
