import { findInformation, helpSourceFor, INFO_TITLES } from "../helpSources";

describe("helpSourceFor (decision 163)", () => {
    it("maps every view to its texts", () => {
        expect(helpSourceFor("prevalence", "chart")).toEqual(
            helpSourceFor("prevalence", "table")
        );
        expect(helpSourceFor("prevalence", "table").information).toEqual({
            endpoint: "prevalence-information",
            bodyField: "content",
        });
        expect(helpSourceFor("resistance", "trend")).toMatchObject({
            tooltip: "trendTooltip",
            information: { endpoint: "trend-information" },
        });
        expect(helpSourceFor("resistance", "substances")).toMatchObject({
            tooltip: "substanceTooltip",
            information: { endpoint: "substance-information" },
        });
        expect(helpSourceFor("resistance", "multi-resistance")).toMatchObject({
            tooltip: "multiTooltip",
            information: { endpoint: "multi-resistance-information" },
        });
        expect(helpSourceFor("typing", "chart").information?.endpoint).toBe(
            "typing-information"
        );
        expect(helpSourceFor("typing", "table")).toEqual(
            helpSourceFor("typing", "chart")
        );
    });
    it("gives the Resistance table no text", () => {
        expect(helpSourceFor("resistance", "table")).toEqual({});
    });
});

describe("findInformation", () => {
    const entries = [
        { title: "Matrix", content: "about matrix" },
        { title: "Matrix group", content: "about groups" },
        { title: "Sampling year", content: "  " },
    ];
    it("matches the CMS title case-insensitively", () => {
        expect(findInformation(entries, "matrixGroup", "en")).toBe(
            "about groups"
        );
        expect(
            findInformation(
                [{ title: "MATRIXGRUPPE", content: "x" }],
                "matrixGroup",
                "de"
            )
        ).toBe("x");
    });
    it("matches the whole title, not a prefix", () => {
        expect(findInformation(entries, "matrix", "en")).toBe("about matrix");
    });
    it("gives nothing for no match or an empty text", () => {
        expect(findInformation(entries, "species", "en")).toBeUndefined();
        expect(findInformation(entries, "years", "en")).toBeUndefined();
    });
    it("names the CMS titles the spec asks for", () => {
        expect(INFO_TITLES.microorganism).toEqual({
            de: "Mikroorganismen",
            en: "Microorganism",
        });
        expect(INFO_TITLES.years.de).toBe("Erhebungsjahr");
        expect(INFO_TITLES.combinations).toEqual({
            de: "Kombinationen",
            en: "Combinations",
        });
    });
});
