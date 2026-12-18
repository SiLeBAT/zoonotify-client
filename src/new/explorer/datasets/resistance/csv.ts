import JSZip from "jszip";
import { ExportFile } from "../../model";
import { dataPackageName, fileTimestamp } from "../../exportNames";
import { BILINGUAL_README, PrevalenceZipInput } from "../prevalence/csv";
import { ResistanceRow } from "./rows";

/** Table and CSV columns in order; names live in `new/Explorer` under `resistance.columns.`. */
export const COLUMNS = [
    "year",
    "organism",
    "superCategorySampleOrigin",
    "sampleOrigin",
    "samplingStage",
    "matrixGroup",
    "matrix",
    "species",
    "substance",
    "rate",
    "tested",
    "resistant",
    "ciMin",
    "ciMax",
] as const;
export type Column = (typeof COLUMNS)[number];

export const NUMERIC_COLUMNS: readonly Column[] = [
    "year",
    "rate",
    "tested",
    "resistant",
    "ciMin",
    "ciMax",
];

/** The value of a column in a row: a number, a label or "" (never undefined). */
export function cellOf(
    row: ResistanceRow,
    column: Column,
    organismLabel: string
): string | number {
    switch (column) {
        case "year":
            return row.year;
        case "organism":
            return organismLabel;
        case "substance":
            return row.substance;
        case "rate":
        case "tested":
        case "resistant":
        case "ciMin":
        case "ciMax":
            return row[column] ?? "";
        default:
            return row.dims[column]?.label ?? "";
    }
}

/** Semicolon-separated, text quoted, numbers bare with `decimal`, BOM for Excel (as Prevalence). */
export function toCsv(
    rows: ResistanceRow[],
    headers: Record<Column, string>,
    organismLabel: string,
    decimal: "." | ","
): string {
    return [
        "\uFEFF" + COLUMNS.map((c) => headers[c]).join(";"),
        ...rows.map((row) =>
            COLUMNS.map((c) => {
                const value = cellOf(row, c, organismLabel);
                return NUMERIC_COLUMNS.includes(c)
                    ? String(value).replace(".", decimal)
                    : `"${String(value).replace(/"/g, '""')}"`;
            }).join(";")
        ),
    ].join("\n");
}

const README = BILINGUAL_README.replace(/prevalence_data/g, "resistance_data");

export interface ResistanceZipInput
    extends Omit<PrevalenceZipInput, "rows" | "headers"> {
    rows: ResistanceRow[];
    headers: Record<Column, string>;
    organismLabel: string;
    /** File name stem of the two CSV files; default `resistance_data`. */
    csvStem?: string;
}

/** The ZIP's files by name: both number formats, the search parameters and the README. */
export function zipContents(input: ResistanceZipInput): Record<string, string> {
    const stamp = fileTimestamp(input.now ?? new Date());
    const stem = input.csvStem ?? "resistance_data";
    const csv = (decimal: "." | ","): string =>
        toCsv(input.rows, input.headers, input.organismLabel, decimal);
    return {
        [`${stem}_dot_${stamp}.csv`]: csv("."),
        [`${stem}_comma_${stamp}.csv`]: csv(","),
        [`search_parameters_${stamp}.txt`]: `Search Parameters - DataStatus ${stamp}\n\n${JSON.stringify(
            input.searchParameters,
            null,
            2
        )}`,
        [`README_${stamp}.txt`]: README,
    };
}

export async function buildResistanceZip(
    input: ResistanceZipInput
): Promise<ExportFile> {
    const zip = new JSZip();
    for (const [name, content] of Object.entries(zipContents(input)))
        zip.file(name, content);
    return {
        filename: dataPackageName(input.now ?? new Date()),
        blob: await zip.generateAsync({ type: "blob" }),
    };
}
