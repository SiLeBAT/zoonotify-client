import {
    countFor,
    drawnKeys,
    groupCombinations,
    OTHER_SUBTYPES,
    rankSubtypes,
    shareOf,
    typingKind,
} from "../chartData";
import { MINIMUM_N } from "../../../minimumN";
import { TypingRow } from "../rows";

const ref = (en: string): { en: string; label: string } => ({
    en,
    label: `${en}-de`,
});

const row = (
    origin: string,
    subtype: string,
    inSubtype: number,
    isolates: number,
    year = 2022
): TypingRow => ({
    id: `${origin}${subtype}${year}`,
    year,
    subtype,
    isolates,
    inSubtype,
    dims: {
        sampleOrigin: ref(origin),
        matrix: ref("Fresh meat"),
        samplingStage: ref("Retail"),
        superCategorySampleOrigin: ref("Chicken"),
        matrixGroup: ref("Meat"),
    },
});

test("typingKind names MRSA and STEC by their abbreviation", () => {
    expect(
        typingKind("Methicillin-resistant Staphylococcus aureus (MRSA)")
    ).toBe("MRSA");
    expect(typingKind("Shigatoxin-producing E. coli (STEC)")).toBe("STEC");
    expect(typingKind("Salmonella spp.")).toBe("Salmonella spp.");
});

test("rows of one combination and year become one group with N and counts", () => {
    const groups = groupCombinations(
        [row("Broilers", "A", 6, 12), row("Broilers", "B", 6, 12)],
        "Salmonella spp."
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].n).toBe(12);
    expect(groups[0].combination).toEqual({
        superCategorySampleOrigin: "",
        sampleOrigin: "Broilers",
        samplingStage: "Retail",
        matrixGroup: "",
        matrix: "Fresh meat",
    });
    expect(groups[0].key).toBe("-~Broilers~Retail~-~Fresh meat");
    expect([...groups[0].counts]).toEqual([
        ["A", 6],
        ["B", 6],
    ]);
});

test("N adds up over isolate sets that differ only in super-category or matrix group, so shares stay within 100 %", () => {
    const other = (r: TypingRow): TypingRow => ({
        ...r,
        id: `${r.id}-b`,
        dims: {
            ...r.dims,
            superCategorySampleOrigin: { en: "Turkey", label: "Turkey" },
        },
    });
    const rows = [
        row("Broilers", "A", 6, 12),
        row("Broilers", "B", 6, 12),
        other(row("Broilers", "A", 20, 20)),
    ];
    const [group] = groupCombinations(rows, "Salmonella spp.");
    expect(group.n).toBe(32);
    const legend = rankSubtypes([group], "Salmonella spp.");
    const total = legend.reduce(
        (sum, s) => sum + shareOf(countFor(group, s, legend), group),
        0
    );
    expect(total).toBeLessThanOrEqual(100.0001);
});

test("the ten most frequent subtypes stay, the rest become 'other'", () => {
    const rows = Array.from({ length: 12 }, (_, i) =>
        row("Broilers", `S${i}`, 100 - i, 1200)
    );
    const groups = groupCombinations(rows, "Salmonella spp.");
    const legend = rankSubtypes(groups, "Salmonella spp.");
    expect(legend).toHaveLength(11);
    expect(legend[0]).toBe("S0");
    expect(legend[10]).toBe(OTHER_SUBTYPES);
    // S10 + S11 = 90 + 89
    expect(countFor(groups[0], OTHER_SUBTYPES, legend)).toBe(179);
    expect(shareOf(179, groups[0])).toBeCloseTo(14.9167, 3);
});

test("no 'other' entry when ten subtypes or fewer exist", () => {
    const groups = groupCombinations(
        [row("Broilers", "A", 5, 10), row("Broilers", "B", 5, 10)],
        "Salmonella spp."
    );
    expect(rankSubtypes(groups, "Salmonella spp.")).toEqual(["A", "B"]);
});

test("combinations below the minimum do not count towards the ranking", () => {
    const groups = groupCombinations(
        [row("Broilers", "A", 9, MINIMUM_N - 1)],
        "Salmonella spp."
    );
    expect(rankSubtypes(groups, "Salmonella spp.")).toEqual([]);
});

test("fixed order for MRSA clonal groups", () => {
    const groups = groupCombinations(
        [
            row("Broilers", "non CC398", 50, 100),
            row("Broilers", "CC398 t011", 10, 100),
            row("Broilers", "CC398 t034", 40, 100),
        ],
        "MRSA"
    );
    expect(rankSubtypes(groups, "MRSA")).toEqual([
        "CC398 t011",
        "CC398 t034",
        "non CC398",
    ]);
});

test("Listeria serotypes in brackets count towards the bare serogroup", () => {
    const groups = groupCombinations(
        [
            row("Broilers", "IIa (1/2a, 3a)", 5, 20),
            row("Broilers", "IIa", 5, 20),
        ],
        "Listeria monocytogenes"
    );
    expect(groups[0].counts.get("IIa")).toBe(10);
});

test("picked combinations win; otherwise all but the hidden ones are drawn", () => {
    const groups = groupCombinations(
        [row("A", "x", 10, 10), row("B", "x", 10, 10)],
        "Salmonella spp."
    );
    const [a, b] = groups;
    expect(drawnKeys(groups, [], []).size).toBe(2);
    expect([...drawnKeys(groups, [a.combination], [])]).toEqual([a.key]);
    expect([...drawnKeys(groups, [], [a.combination])]).toEqual([b.key]);
});
