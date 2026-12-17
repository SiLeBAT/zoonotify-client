import { pngFilename, titleLayout } from "../chartPng";
import { linesOf } from "../TypingBarChart";

const measure = (s: string): number => s.length * 10;

test("a long title wraps within the canvas and adds its lines to the height", () => {
    const title = "Methicillin-resistente Staphylococcus aureus (MRSA) · 2025";
    const { width, lines, height } = titleLayout(title, 300, measure);
    expect(width).toBe(480);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(" ")).toBe(title);
    for (const line of lines)
        expect(measure(line)).toBeLessThanOrEqual(width - 32);
    expect(height).toBeGreaterThan(titleLayout("Short", 300, measure).height);
});

test("a short title takes one line; a wide chart widens the canvas", () => {
    const { width, lines } = titleLayout(
        "Salmonella spp. · 2025",
        900,
        measure
    );
    expect(width).toBe(932);
    expect(lines).toHaveLength(1);
});

test("the file name carries organism, year and date", () => {
    expect(
        pngFilename(
            "Methicillin-resistant Staphylococcus aureus (MRSA)",
            2025,
            new Date("2026-12-17T10:00:00Z")
        )
    ).toBe(
        "zoonotify-typing-methicillin-resistant-staphylococcus-aureus-mrsa-2025-2026-12-17.png"
    );
});

test('"N = 11" is never split across lines', () => {
    const lines = linesOf(
        "Broilers, Fresh meat, Retail, N\u00a0=\u00a011",
        150
    );
    expect(lines.length).toBeGreaterThan(1);
    expect(lines[lines.length - 1]).toContain("N\u00a0=\u00a011");
});
