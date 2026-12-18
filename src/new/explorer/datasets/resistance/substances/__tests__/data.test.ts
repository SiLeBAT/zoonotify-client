import { ResistanceRow } from "../../rows";
import {
    buildGroups,
    chartRows,
    exportRows,
    listedGroups,
    MAX_PICKS,
    resolvePicks,
    resolveYear,
    togglePick,
    yearsOf,
} from "../data";

let n = 0;
function row(
    matrix: string,
    substance: string,
    year: number,
    tested: number | null,
    rate: number | null = 10,
    species?: string
): ResistanceRow {
    n += 1;
    return {
        id: `r${n}`,
        year,
        substance,
        rate,
        tested,
        resistant: tested === null ? null : Math.round(tested / 10),
        ciMin: 2,
        ciMax: 25,
        dims: {
            matrix: { en: matrix, label: `${matrix} (de)` },
            ...(species ? { species: { en: species, label: species } } : {}),
        },
    };
}

/** Eight plottable combinations A..H (N = 100 down to 30) and one small one. */
const many = (): ResistanceRow[] => [
    ...["A", "B", "C", "D", "E", "F", "G", "H"].flatMap((m, i) => [
        row(m, "CHL", 2024, 100 - i * 10),
        row(m, "AMP", 2024, 90 - i * 10),
    ]),
    row("Small", "CHL", 2024, 9),
    row("A", "CHL", 2023, 50),
];

describe("substance graph data", () => {
    it("lists the years newest first and defaults to the latest", () => {
        expect(yearsOf(many())).toEqual([2024, 2023]);
        expect(resolveYear(undefined, [2024, 2023])).toBe(2024);
        expect(resolveYear(2023, [2024, 2023])).toBe(2023);
        expect(resolveYear(1999, [2024, 2023])).toBe(2024);
    });

    it("takes a combination's N as its largest tested count and marks N under 10 as not plotted", () => {
        const groups = buildGroups(many(), 2024, false);
        const a = groups.find((g) => g.combination.matrix === "A");
        expect(a?.n).toBe(100);
        expect(a?.plotted).toBe(true);
        const small = groups.find((g) => g.combination.matrix === "Small");
        expect(small).toMatchObject({ n: 9, plotted: false });
        // plotted first, biggest N first; the small one last
        expect(groups.map((g) => g.combination.matrix)).toEqual([
            "A",
            "B",
            "C",
            "D",
            "E",
            "F",
            "G",
            "H",
            "Small",
        ]);
        expect(a?.label).toBe("A (de)");
        expect(a?.key).toBe("-~-~-~-~A");
    });

    it("keeps the species in the key and label only where the organism has it", () => {
        const rows = [row("M", "CHL", 2024, 20, 5, "C. coli")];
        const [g] = buildGroups(rows, 2024, true);
        expect(g.key).toBe("C. coli~-~-~-~-~M");
        expect(g.label).toBe("C. coli · M (de)");
    });

    it("picks the top 4 plotted combinations by default and never a small one", () => {
        const groups = buildGroups(many(), 2024, false);
        expect(
            resolvePicks([], groups).map((g) => g.combination.matrix)
        ).toEqual(["A", "B", "C", "D"]);
        const small = groups[groups.length - 1].combination;
        const picked = resolvePicks([small, groups[5].combination], groups);
        expect(picked.map((g) => g.combination.matrix)).toEqual(["F"]);
    });

    it("caps picks at 8 and reports the ninth", () => {
        const groups = buildGroups(many(), 2024, false).filter(
            (g) => g.plotted
        );
        expect(MAX_PICKS).toBe(8);
        const nine = [...groups, { ...groups[0], key: "x" }];
        expect(
            resolvePicks(
                groups.map((g) => g.combination),
                nine
            )
        ).toHaveLength(8);
        expect(togglePick(groups, nine[8])).toEqual({ kind: "cap" });
        expect(togglePick([groups[0]], groups[0])).toEqual({ kind: "last" });
        const removed = togglePick(groups.slice(0, 2), groups[0]);
        expect(removed).toEqual({ kind: "changed", picks: [groups[1]] });
    });

    it("lists the picks first, then the top combinations up to 8, when collapsed", () => {
        const groups = buildGroups(many(), 2024, false);
        const picks = [groups[7]];
        const listed = listedGroups(groups, picks, true);
        expect(listed.map((g) => g.combination.matrix)).toEqual([
            "H",
            "A",
            "B",
            "C",
            "D",
            "E",
            "F",
            "G",
        ]);
        expect(listedGroups(groups, picks, false)).toHaveLength(9);
    });

    it("builds chart rows per substance with bars only where the row has N >= 10", () => {
        const rows = [
            row("A", "CHL", 2024, 50, 12.5),
            row("A", "AMP", 2024, 8, 30),
            row("B", "CHL", 2024, 40, 7),
        ];
        const groups = buildGroups(rows, 2024, false);
        const { substances, data } = chartRows(groups);
        expect(substances).toEqual(["CHL"]);
        expect(data).toEqual([
            {
                substance: "CHL",
                v0: 12.5,
                e0: [10.5, 12.5],
                v1: 7,
                e1: [5, 18],
            },
        ]);
    });

    it("exports the rows of the picked combinations in the shown year, small bars included", () => {
        const rows = many();
        const groups = buildGroups(rows, 2024, false);
        const out = exportRows(rows, 2024, groups.slice(0, 2), false);
        expect(out).toHaveLength(4);
        expect(new Set(out.map((r) => r.dims.matrix?.en))).toEqual(
            new Set(["A", "B"])
        );
    });
});
