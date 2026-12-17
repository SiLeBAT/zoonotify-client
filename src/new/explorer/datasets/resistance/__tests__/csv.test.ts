import { toCsv, zipContents, Column, COLUMNS } from "../csv";
import { ResistanceRow } from "../rows";

const row: ResistanceRow = {
    id: "r1",
    year: 2019,
    substance: "CHL",
    rate: 12.5,
    tested: 8,
    resistant: 1,
    ciMin: null,
    ciMax: 40.25,
    dims: {
        matrix: { en: "Fresh meat", label: 'Frisch "fleisch"' },
        species: { en: "C. jejuni", label: "C. jejuni" },
    },
};
const headers = Object.fromEntries(COLUMNS.map((c) => [c, c])) as Record<
    Column,
    string
>;

describe("resistance CSV", () => {
    it("writes both number formats, quoted text and empty cells", () => {
        expect(
            toCsv([row], headers, "Campylobacter spp.", ".").split("\n")[1]
        ).toBe(
            '2019;"Campylobacter spp.";"";"";"";"";"Frisch ""fleisch""";"C. jejuni";"CHL";12.5;8;1;;40.25'
        );
        expect(toCsv([row], headers, "X", ",")).toContain(";12,5;8;1;;40,25");
    });

    it("packs two CSVs, the parameters and a README that names the resistance files", () => {
        const files = zipContents({
            rows: [row],
            headers,
            organismLabel: "X",
            searchParameters: { a: 1 },
            now: new Date("2026-12-17T10:00:00Z"),
        });
        expect(Object.keys(files)).toEqual([
            "resistance_data_dot_2026-12-17T10-00-00-000Z.csv",
            "resistance_data_comma_2026-12-17T10-00-00-000Z.csv",
            "search_parameters_2026-12-17T10-00-00-000Z.txt",
            "README_2026-12-17T10-00-00-000Z.txt",
        ]);
        const readme = files["README_2026-12-17T10-00-00-000Z.txt"];
        expect(readme).toContain("resistance_data_dot.csv");
        expect(readme).not.toContain("prevalence");
    });
});
