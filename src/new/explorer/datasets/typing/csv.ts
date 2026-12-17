import JSZip from "jszip";
import { ExportFile } from "../../model";
import { fileTimestamp } from "../prevalence/csv";
import { Figure } from "./models";

export const CSV_COLUMNS = [
    "year",
    "combination",
    "n",
    "subtype",
    "isolates",
    "share",
] as const;
export type CsvColumn = (typeof CSV_COLUMNS)[number];

/** Share in percent with two decimals. */
const roundShare = (share: number): number => Math.round(share * 100) / 100;

/**
 * Semicolon-separated, text quoted, numbers bare with `decimal` as the separator, a BOM so Excel
 * reads UTF-8 (the layout of the Prevalence download). `subtypeName` turns the lumped entry into
 * its name.
 */
export function toCsv(
    figures: Figure[],
    headers: Record<CsvColumn, string>,
    decimal: "." | ",",
    subtypeName: (subtype: string) => string
): string {
    const text = (value: string): string => `"${value.replace(/"/g, '""')}"`;
    const num = (value: number): string => String(value).replace(".", decimal);
    return [
        "\uFEFF" + CSV_COLUMNS.map((c) => headers[c]).join(";"),
        ...figures.map((f) =>
            [
                String(f.year),
                text(f.combination),
                num(f.n),
                text(subtypeName(f.subtype)),
                num(f.isolates),
                num(roundShare(f.share)),
            ].join(";")
        ),
    ].join("\n");
}

const README_DE = `Dieser ZooNotify-Daten-Download (Typisierung) enthält diese README-Datei, zwei CSV-Dateien und eine zusätzliche Textdatei.

typing_data_dot.csv: für Software mit deutschen Spracheinstellungen
Punkt als Dezimaltrennzeichen. Diese Datei lässt sich in Programmen öffnen, die Kommas als Dezimaltrennzeichen verwenden (z. B. Microsoft Excel oder LibreOffice Calc mit deutschen Spracheinstellungen).

typing_data_comma.csv: für Software mit englischen Spracheinstellungen
Komma als Dezimaltrennzeichen. Diese Datei lässt sich in Programmen öffnen, die Punkte als Dezimaltrennzeichen verwenden.

Spalten: Probenahmejahr, Kombination (Probenherkunft, Matrix, Probenahmestufe), N (Isolate der Kombination), Subtyp, Isolate (Anzahl der Isolate des Subtyps) und Anteil (in Prozent der Isolate der Kombination). Die zehn häufigsten Subtypen sind einzeln aufgeführt, alle übrigen sind in einer Zeile zusammengefasst.

search_parameters.txt
Enthält die in ZooNotify gewählten Parameter. Die CSV-Dateien enthalten nur Daten, die diesen Kriterien entsprechen.`;

const README_EN = `This ZooNotify data download (typing) contains this README file, two CSV files and one additional text file.

typing_data_dot.csv: for software with German language settings
Dot as the decimal separator. Open it in software that uses commas as decimal separators (for example Microsoft Excel or LibreOffice Calc with German language settings).

typing_data_comma.csv: for software with English language settings
Comma as the decimal separator. Open it in software that uses dots as decimal separators.

Columns: sampling year, combination (sample origin, matrix, sampling stage), N (isolates of the combination), subtype, isolates (isolates of the subtype) and share (percent of the combination's isolates). The ten most frequent subtypes are listed one by one, all others are summed in one line.

search_parameters.txt
Holds the parameters chosen in ZooNotify. The CSV files contain only data matching these criteria.`;

/** German first, English second: one file for both audiences. */
export const BILINGUAL_README = `${README_DE}\n\n----------------------------------------\n\n${README_EN}\n`;

export interface TypingZipInput {
    figures: Figure[];
    headers: Record<CsvColumn, string>;
    subtypeName: (subtype: string) => string;
    searchParameters: Record<string, unknown>;
    now?: Date;
}

/** The ZIP's files by name. */
export function zipContents(input: TypingZipInput): Record<string, string> {
    const stamp = fileTimestamp(input.now ?? new Date());
    return {
        [`typing_data_dot_${stamp}.csv`]: toCsv(
            input.figures,
            input.headers,
            ".",
            input.subtypeName
        ),
        [`typing_data_comma_${stamp}.csv`]: toCsv(
            input.figures,
            input.headers,
            ",",
            input.subtypeName
        ),
        [`search_parameters_${stamp}.txt`]: `Search Parameters - DataStatus ${stamp}\n\n${JSON.stringify(
            input.searchParameters,
            null,
            2
        )}`,
        [`README_${stamp}.txt`]: BILINGUAL_README,
    };
}

/** `typing_data_package_<stamp>.zip` with the files of zipContents. */
export async function buildTypingZip(
    input: TypingZipInput
): Promise<ExportFile> {
    const zip = new JSZip();
    for (const [name, content] of Object.entries(zipContents(input)))
        zip.file(name, content);
    const blob = await zip.generateAsync({ type: "blob" });
    return {
        filename: `typing_data_package_${fileTimestamp(
            input.now ?? new Date()
        )}.zip`,
        blob,
    };
}
