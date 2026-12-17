import { toCsv, zipContents, CsvColumn, CSV_COLUMNS } from "../csv";
import { PrevalenceRow } from "../rows";

const headers = Object.fromEntries(
    CSV_COLUMNS.map((c) => [c, c.toUpperCase()])
) as Record<CsvColumn, string>;

const row: PrevalenceRow = {
    id: "p1",
    year: 2011,
    organism: { en: "Salmonella spp.", label: "Salmonella spp." },
    dims: {
        sampleOrigin: { en: "Cattle", label: 'Rind "extra"' },
        matrix: { en: "Fresh meat", label: "Frischfleisch" },
        samplingStage: null,
    },
    samples: 398,
    positives: 12,
    percentPositive: 3.01,
    ciMin: 1.6,
    ciMax: null,
};

describe("toCsv", () => {
    it("writes a BOM and header, quoted text, bare numbers, in the column order", () => {
        const [head, line] = toCsv([row], headers, ".").split("\n");
        expect(head).toBe(
            "\uFEFFYEAR;ORGANISM;SAMPLEORIGIN;SUPERCATEGORYSAMPLEORIGIN;SAMPLINGSTAGE;MATRIX;MATRIXGROUP;SAMPLES;POSITIVES;PERCENTPOSITIVE;CIMIN;CIMAX"
        );
        expect(line).toBe(
            '2011;"Salmonella spp.";"Rind ""extra""";"";"";"Frischfleisch";"";398;12;3.01;1.6;'
        );
    });

    it("uses the decimal separator asked for", () => {
        expect(toCsv([row], headers, ",").split("\n")[1]).toContain(
            ";3,01;1,6;"
        );
    });
});

describe("zipContents", () => {
    it("holds a dot and a comma CSV, the search parameters and a README in both languages", () => {
        const files = zipContents({
            rows: [row],
            headers,
            searchParameters: { organism: "Salmonella spp." },
            now: new Date("2026-12-16T10:20:30.123Z"),
        });
        expect(Object.keys(files)).toEqual([
            "prevalence_data_dot_2026-12-16T10-20-30-123Z.csv",
            "prevalence_data_comma_2026-12-16T10-20-30-123Z.csv",
            "search_parameters_2026-12-16T10-20-30-123Z.txt",
            "README_2026-12-16T10-20-30-123Z.txt",
        ]);
        const search = files["search_parameters_2026-12-16T10-20-30-123Z.txt"];
        expect(search).toContain('"organism": "Salmonella spp."');
        const readme = files["README_2026-12-16T10-20-30-123Z.txt"];
        expect(readme).toContain("Dieser ZooNotify-Daten-Download");
        expect(readme).toContain("This ZooNotify data download");
    });
});
