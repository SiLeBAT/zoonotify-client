import { widthForTitle, wrapText } from "../png";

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

describe("widthForTitle", () => {
    it("needs no room without a logo", () => {
        expect(widthForTitle(300, null)).toBe(0);
    });

    it("keeps the title clear of the logo", () => {
        const logo = { image: {} as HTMLImageElement, width: 90, height: 30 };
        expect(widthForTitle(300, logo)).toBe(300 + 90 + 3 * 16);
    });
});
