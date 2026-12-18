import { compactRowHeight, labelWidth } from "../TypingBarChart";

describe("compact layout", () => {
    it("gives a band room for the name above the bar and the same below, so the bar stays centred", () => {
        expect(compactRowHeight(1)).toBeGreaterThan(22 + 2 * 15);
        expect(compactRowHeight(3) - compactRowHeight(2)).toBe(30);
    });

    it("the wide layout still reserves a label column", () => {
        expect(labelWidth(1000)).toBeGreaterThan(300);
    });
});
