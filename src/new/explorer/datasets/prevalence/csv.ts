import JSZip from "jszip";
import { ExportFile } from "../../model";
import { PrevalenceRow } from "./rows";

/** CSV columns in order; `header` is a key of the `new/Explorer` namespace under `prevalence.columns.`. */
export const CSV_COLUMNS = [
    "year",
    "organism",
    "sampleOrigin",
    "superCategorySampleOrigin",
    "samplingStage",
    "matrix",
    "matrixGroup",
    "samples",
    "positives",
    "percentPositive",
    "ciMin",
    "ciMax",
] as const;
export type CsvColumn = (typeof CSV_COLUMNS)[number];

const NUMERIC: readonly CsvColumn[] = [
    "year",
    "samples",
    "positives",
    "percentPositive",
    "ciMin",
    "ciMax",
];

/** The value of a column in a row: a number, a label or "" (never undefined). */
export function cellOf(row: PrevalenceRow, column: CsvColumn): string | number {
    switch (column) {
        case "year":
            return row.year;
        case "organism":
            return row.organism.label;
        case "samples":
            return row.samples ?? "";
        case "positives":
            return row.positives ?? "";
        case "percentPositive":
            return row.percentPositive ?? "";
        case "ciMin":
            return row.ciMin ?? "";
        case "ciMax":
            return row.ciMax ?? "";
        default:
            return row.dims[column]?.label ?? "";
    }
}

/**
 * Semicolon-separated, text quoted, numbers bare with `decimal` as the separator, a BOM so Excel
 * reads UTF-8. Same layout as the current frontend's download.
 */
export function toCsv(
    rows: PrevalenceRow[],
    headers: Record<CsvColumn, string>,
    decimal: "." | ","
): string {
    const lines = [
        "\uFEFF" + CSV_COLUMNS.map((c) => headers[c]).join(";"),
        ...rows.map((row) =>
            CSV_COLUMNS.map((c) => {
                const value = cellOf(row, c);
                return NUMERIC.includes(c)
                    ? String(value).replace(".", decimal)
                    : `"${String(value).replace(/"/g, '""')}"`;
            }).join(";")
        ),
    ];
    return lines.join("\n");
}

const README_DE = `Dieser ZooNotify-Daten-Download enthält diese README-Datei, zwei CSV-Dateien und eine zusätzliche Textdatei. Der Inhalt und die Verwendung dieser Dateien wird im Folgenden erläutert.

prevalence_data_dot.csv: für Software mit deutschen Spracheinstellungen
Diese Datei enthält punktgetrennte Daten, die das korrekte Zahlenformat in Softwareprogrammen (wie Microsoft Office Excel oder LibreOffice Sheets) mit deutschen Spracheinstellungen unterstützen. Diese Datei kann in Programmen geöffnet werden, die Kommas als Dezimaltrennzeichen verwenden.

prevalence_data_comma.csv: für Software mit englischen Spracheeinstellungen
Diese Datei enthält kommagetrennte Daten, die das korrekte Zahlenformat in Softwareprogrammen (wie Microsoft Office Excel oder LibreOffice Sheets) mit englischen Spracheinstellungen unterstützen. Diese Datei kann in Programmen geöffnet werden, die Punkte als Dezimaltrennzeichen verwenden.

search_parameters.txt
In der Textdatei search_parameters.txt finden Sie Informationen zu den Parametern, die Sie im Filter von ZooNotify ausgewählt haben, bevor Sie die Daten heruntergeladen haben. Die heruntergeladenen CSV-Dateien enthalten nur Daten, die mit den in der Datei search_parameters.txt angegebenen Kriterien übereinstimmen.`;

const README_EN = `This ZooNotify data download contains this README-file, two CSV-files and one additional text file. The content and use of these files is explained below.

prevalence_data_dot.csv: for software with German language settings
This file contains dot-separated data, which supports the correct format of numbers in software programmes (like Microsoft Office Excel or LibreOffice Sheets) with German language settings. This file can be opened in software which use commas as decimal separators.

prevalence_data_comma.csv: for software with English language settings
This file contains comma-separated data, which supports the correct format of numbers in software programmes (like Microsoft Office Excel or LibreOffice Sheets) with English language settings. This file can be opened in software which use dots as decimal separators.

search_parameters.txt
In the text file search_parameters.txt you will find information about the parameters you have selected in the filter on ZooNotify before you downloaded the data. The downloaded CSV-files only contain data that matches the search criteria specified in the search_parameters.txt file.`;

/** German first, English second: one file for both audiences. */
export const BILINGUAL_README = `${README_DE}\n\n----------------------------------------\n\n${README_EN}\n`;

/** `2026-12-16T10-20-30-123Z`, safe in file names. */
export const fileTimestamp = (date: Date): string =>
    date.toISOString().replace(/[:.]/g, "-");

export interface PrevalenceZipInput {
    rows: PrevalenceRow[];
    headers: Record<CsvColumn, string>;
    /** What the visitor filtered on, as plain data (organism, filters, years, link). */
    searchParameters: Record<string, unknown>;
    now?: Date;
}

/** The ZIP's files by name (the content is what the tests and the zipper both use). */
export function zipContents(input: PrevalenceZipInput): Record<string, string> {
    const stamp = fileTimestamp(input.now ?? new Date());
    return {
        [`prevalence_data_dot_${stamp}.csv`]: toCsv(
            input.rows,
            input.headers,
            "."
        ),
        [`prevalence_data_comma_${stamp}.csv`]: toCsv(
            input.rows,
            input.headers,
            ","
        ),
        [`search_parameters_${stamp}.txt`]: `Search Parameters - DataStatus ${stamp}\n\n${JSON.stringify(
            input.searchParameters,
            null,
            2
        )}`,
        [`README_${stamp}.txt`]: BILINGUAL_README,
    };
}

/** The download: `data_package_<stamp>.zip` with the files of zipContents. */
export async function buildPrevalenceZip(
    input: PrevalenceZipInput
): Promise<ExportFile> {
    const zip = new JSZip();
    for (const [name, content] of Object.entries(zipContents(input)))
        zip.file(name, content);
    const blob = await zip.generateAsync({ type: "blob" });
    return {
        filename: `data_package_${fileTimestamp(input.now ?? new Date())}.zip`,
        blob,
    };
}
