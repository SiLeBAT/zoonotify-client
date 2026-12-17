import { zipContents, toCsv, CSV_COLUMNS } from "../csv";
import { OTHER_SUBTYPES } from "../chartData";
import { Figure } from "../models";

const headers = Object.fromEntries(CSV_COLUMNS.map((c) => [c, c])) as Record<
    (typeof CSV_COLUMNS)[number],
    string
>;
const figs: Figure[] = [
    {
        year: 2025,
        combination: 'Broilers, "Meat", Retail',
        n: 12,
        subtype: "S. A",
        isolates: 6,
        share: 50,
    },
    {
        year: 2025,
        combination: "Broilers, Meat, Retail",
        n: 12,
        subtype: OTHER_SUBTYPES,
        isolates: 1,
        share: 8.3333,
    },
];
const name = (s: string): string =>
    s === OTHER_SUBTYPES ? "Andere Serovare" : s;

test("CSV: BOM, header, quoted text, bare numbers with the chosen decimal sign", () => {
    const dot = toCsv(figs, headers, ".", name).split("\n");
    expect(dot[0]).toBe("\uFEFFyear;combination;n;subtype;isolates;share");
    expect(dot[1]).toBe('2025;"Broilers, ""Meat"", Retail";12;"S. A";6;50');
    expect(dot[2]).toContain('"Andere Serovare";1;8.33');
    expect(toCsv(figs, headers, ",", name).split("\n")[2]).toContain(";8,33");
});

test("the ZIP holds two CSV files, the search parameters and a bilingual README", () => {
    const files = zipContents({
        figures: figs,
        headers,
        subtypeName: name,
        searchParameters: { organism: "Salmonella spp." },
        now: new Date("2026-12-17T10:00:00Z"),
    });
    expect(Object.keys(files)).toEqual([
        "typing_data_dot_2026-12-17T10-00-00-000Z.csv",
        "typing_data_comma_2026-12-17T10-00-00-000Z.csv",
        "search_parameters_2026-12-17T10-00-00-000Z.txt",
        "README_2026-12-17T10-00-00-000Z.txt",
    ]);
    expect(files["README_2026-12-17T10-00-00-000Z.txt"]).toContain("Spalten");
    expect(files["README_2026-12-17T10-00-00-000Z.txt"]).toContain("Columns");
});
