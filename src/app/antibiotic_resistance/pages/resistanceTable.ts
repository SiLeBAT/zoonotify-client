import type { ChartTable } from "./chartTable";
import type { ResistanceApiItem } from "./resistanceHelpers";

/** The columns of the Trend and Substance Graphs' data download, in order. */
export const RESISTANCE_TABLE_COLUMNS = [
    "microorganism",
    "samplingYear",
    "superCategorySampleOrigin",
    "sampleOrigin",
    "samplingStage",
    "matrixGroup",
    "matrix",
    "antimicrobialSubstance",
    "specie",
    "resistenzrate",
    "anzahlGetesteterIsolate",
    "anzahlResistenterIsolate",
    "minKonfidenzintervall",
    "maxKonfidenzintervall",
] as const;

export type ResistanceTableColumn = (typeof RESISTANCE_TABLE_COLUMNS)[number];

export interface ResistanceTableOptions {
    /** Not on the rows: every row of one graph belongs to it. */
    microorganism: string;
    /** Localized, one per column of `RESISTANCE_TABLE_COLUMNS`. */
    headers: string[];
    decimalSep: "." | ",";
}

/**
 * One row per resistance row, as display text: relations by name, numbers
 * with the given decimal separator, missing values empty.
 */
export function resistanceTable(
    rows: ResistanceApiItem[],
    { microorganism, headers, decimalSep }: ResistanceTableOptions
): ChartTable {
    const cell = (
        row: ResistanceApiItem,
        column: ResistanceTableColumn
    ): string => {
        if (column === "microorganism") return microorganism;
        const value: unknown = row[column];
        if (value == null) return "";
        if (typeof value === "number") {
            const text = value.toString();
            return decimalSep === "," ? text.replace(".", ",") : text;
        }
        if (typeof value === "object") {
            const name = (value as { name?: unknown }).name;
            return name != null ? String(name) : JSON.stringify(value);
        }
        return String(value);
    };

    return {
        headers,
        rows: rows.map((row) =>
            RESISTANCE_TABLE_COLUMNS.map((column) => cell(row, column))
        ),
    };
}
