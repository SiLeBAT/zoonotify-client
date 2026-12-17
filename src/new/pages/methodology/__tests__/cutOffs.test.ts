import {
    buildCutOffTable,
    CutOffEntry,
    cutOffCsv,
    formatNumber,
    ResistanceTableEntry,
} from "../cutOffs";

const cut = (
    year: number,
    code: string | null,
    over: Record<string, unknown> = {}
): CutOffEntry => ({
    year,
    substanzklasse: "Aminoglycoside",
    min: 0.25,
    max: 32,
    cutOff: "2",
    antibiotic: code ? { name: `Name ${code}`, shortName: code } : null,
    ...over,
});

const table: ResistanceTableEntry = {
    table_id: "1",
    title: "Resistance testing of _E. coli_",
    description: "Overview",
    cut_offs: [
        cut(2010, "GEN"),
        cut(2011, "GEN", { cutOff: "4" }),
        cut(2010, "AMP", { substanzklasse: "Penicilline", min: 1, max: 64 }),
        cut(2011, null),
    ],
};

describe("buildCutOffTable", () => {
    const built = buildCutOffTable(table);

    it("lists years newest first", () => {
        expect(built.years).toEqual([2011, 2010]);
    });

    it("has one row per substance, ordered by class then name, with a cell per year", () => {
        expect(built.rows.map((r) => r.code)).toEqual(["GEN", "AMP"]);
        const gen = built.rows[0];
        expect(gen).toMatchObject({
            className: "Aminoglycoside",
            substance: "Name GEN",
        });
        expect(gen.byYear[2011]).toEqual({ cutOff: "4", min: 0.25, max: 32 });
        expect(built.rows[1].byYear[2011]).toBeUndefined();
    });

    it("skips cut-offs without a substance or year", () => {
        expect(built.rows).toHaveLength(2);
    });

    it("keeps id, title and description", () => {
        expect(built).toMatchObject({ id: "1", description: "Overview" });
    });
});

describe("formatNumber", () => {
    it("uses the language's decimal separator and blanks missing values", () => {
        expect(formatNumber(0.25, "de")).toBe("0,25");
        expect(formatNumber(0.25, "en")).toBe("0.25");
        expect(formatNumber(null, "en")).toBe("");
        expect(formatNumber("2", "de")).toBe("2");
    });
});

describe("cutOffCsv", () => {
    const labels = {
        code: "Code",
        className: "Class",
        substance: "Substance",
        cutOff: "cut-off",
        max: "max",
        min: "min",
    };
    const lines = cutOffCsv(buildCutOffTable(table), labels, "de")
        .replace("\uFEFF", "")
        .split("\n");

    it("starts with a BOM and a semicolon header with three columns per year", () => {
        expect(
            cutOffCsv(buildCutOffTable(table), labels, "de").startsWith(
                "\uFEFF"
            )
        ).toBe(true);
        expect(lines[0]).toBe(
            "Code;Class;Substance;2011 cut-off;2011 max;2011 min;2010 cut-off;2010 max;2010 min"
        );
    });

    it("quotes text, writes numbers with the decimal separator and leaves gaps empty", () => {
        expect(lines[1]).toBe(
            '"GEN";"Aminoglycoside";"Name GEN";4;32;0,25;2;32;0,25'
        );
        expect(lines[2]).toBe('"AMP";"Penicilline";"Name AMP";;;;2;64;1');
    });
});
