import { pngFilename, wrapText } from "../png";

describe("pngFilename", () => {
    it("is named after the organism and the day", () => {
        expect(
            pngFilename("Salmonella spp.", new Date("2026-12-17T09:52:00Z"))
        ).toBe("zoonotify-prevalence-salmonella-spp-2026-12-17.png");
    });
});

describe("wrapText", () => {
    const measure = (s: string): number => s.length * 10;
    it("breaks at word boundaries and keeps long words whole", () => {
        expect(wrapText("aa bb cc dd", 50, measure)).toEqual([
            "aa bb",
            "cc dd",
        ]);
        expect(wrapText("abcdefghij kl", 50, measure)).toEqual([
            "abcdefghij",
            "kl",
        ]);
        expect(wrapText("", 50, measure)).toEqual([]);
    });
});
