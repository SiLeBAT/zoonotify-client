import JSZip from "jszip";
import { ExportFile } from "../../../model";
import { fileTimestamp } from "../../prevalence/csv";
import { Bar } from "./bars";

export type MultiColumn =
    | "combination"
    | "group"
    | "isolates"
    | "tested"
    | "proportion";

const COLUMNS: readonly MultiColumn[] = [
    "combination",
    "group",
    "isolates",
    "tested",
    "proportion",
];

const text = (s: string): string => `"${s.replace(/"/g, '""')}"`;

/**
 * Semicolon-separated like the other explorer downloads: one row per combination and resistance
 * group with its isolates, the combination's tested isolates (N) and the group's share in percent.
 */
export function toMultiCsv(
    bars: readonly Bar[],
    headers: Record<MultiColumn, string>,
    groupLabel: (code: number) => string,
    decimal: "." | ","
): string {
    return [
        "\uFEFF" + COLUMNS.map((c) => headers[c]).join(";"),
        ...bars.flatMap((bar) =>
            bar.groups.map((g) =>
                [
                    text(bar.name),
                    text(groupLabel(g.code)),
                    g.count,
                    bar.n,
                    (g.share * 100).toFixed(1).replace(".", decimal),
                ].join(";")
            )
        ),
    ].join("\n");
}

export interface MultiZipInput {
    bars: readonly Bar[];
    headers: Record<MultiColumn, string>;
    groupLabel: (code: number) => string;
    readme: string;
    searchParameters: unknown;
    now?: Date;
}

/** The ZIP's files by name. */
export function multiZipContents(input: MultiZipInput): Record<string, string> {
    const stamp = fileTimestamp(input.now ?? new Date());
    const csv = (decimal: "." | ","): string =>
        toMultiCsv(input.bars, input.headers, input.groupLabel, decimal);
    return {
        [`multi_resistance_dot_${stamp}.csv`]: csv("."),
        [`multi_resistance_comma_${stamp}.csv`]: csv(","),
        [`search_parameters_${stamp}.txt`]: `Search Parameters - DataStatus ${stamp}\n\n${JSON.stringify(
            input.searchParameters,
            null,
            2
        )}`,
        [`README_${stamp}.txt`]: input.readme,
    };
}

export async function buildMultiZip(input: MultiZipInput): Promise<ExportFile> {
    const zip = new JSZip();
    for (const [name, content] of Object.entries(multiZipContents(input)))
        zip.file(name, content);
    return {
        filename: `data_package_${fileTimestamp(input.now ?? new Date())}.zip`,
        blob: await zip.generateAsync({ type: "blob" }),
    };
}
