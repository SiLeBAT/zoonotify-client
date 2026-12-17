export interface CutOffEntry {
    year?: number | null;
    substanzklasse?: string | null;
    min?: number | null;
    max?: number | null;
    cutOff?: string | null;
    antibiotic?: { name?: string | null; shortName?: string | null } | null;
}

/** One `resistance-tables` row of the CMS (Strapi v5, flat) with its `cut_offs` component populated. */
export interface ResistanceTableEntry {
    table_id: string;
    title: string;
    description: string;
    cut_offs?: CutOffEntry[] | null;
}

export interface CutOffCell {
    cutOff?: string | null;
    min?: number | null;
    max?: number | null;
}

export interface CutOffRow {
    code: string;
    className: string;
    substance: string;
    byYear: Record<number, CutOffCell>;
}

/** The cut-off table of one organism, ready to show. */
export interface CutOffTable {
    id: string;
    title: string;
    description: string;
    /** Newest first. */
    years: number[];
    rows: CutOffRow[];
}

export function buildCutOffTable(entry: ResistanceTableEntry): CutOffTable {
    const rows = new Map<string, CutOffRow>();
    const years = new Set<number>();
    for (const cut of entry.cut_offs ?? []) {
        const code = cut.antibiotic?.shortName?.trim();
        if (!code || cut.year == null) continue;
        years.add(cut.year);
        let row = rows.get(code);
        if (!row) {
            row = {
                code,
                className: cut.substanzklasse ?? "",
                substance: cut.antibiotic?.name ?? "",
                byYear: {},
            };
            rows.set(code, row);
        }
        row.byYear[cut.year] = {
            cutOff: cut.cutOff,
            min: cut.min,
            max: cut.max,
        };
    }
    return {
        id: entry.table_id,
        title: entry.title,
        description: entry.description,
        years: [...years].sort((a, b) => b - a),
        rows: [...rows.values()].sort(
            (a, b) =>
                a.className.localeCompare(b.className) ||
                a.substance.localeCompare(b.substance)
        ),
    };
}

/** A number as text with the language's decimal separator; missing values are empty. */
export function formatNumber(
    value: number | string | null | undefined,
    language: string
): string {
    if (value == null) return "";
    const text = String(value);
    return language === "de" ? text.replace(".", ",") : text;
}

export interface CutOffLabels {
    code: string;
    className: string;
    substance: string;
    cutOff: string;
    max: string;
    min: string;
}

const NUMERIC = /^-?\d+(\.\d+)?$/;

/**
 * CSV of the table: semicolon-separated, text quoted, numbers bare with the
 * language's decimal separator, a BOM so Excel reads UTF-8 (same layout as the
 * explorer's downloads). Per year: cut-off, max, min.
 */
export function cutOffCsv(
    table: CutOffTable,
    labels: CutOffLabels,
    language: string
): string {
    const quote = (text: string): string => `"${text.replace(/"/g, '""')}"`;
    const number = (value: number | string | null | undefined): string => {
        if (value == null) return "";
        return NUMERIC.test(String(value))
            ? formatNumber(value, language)
            : quote(String(value));
    };
    const header = [
        labels.code,
        labels.className,
        labels.substance,
        ...table.years.flatMap((year) => [
            `${year} ${labels.cutOff}`,
            `${year} ${labels.max}`,
            `${year} ${labels.min}`,
        ]),
    ].join(";");
    const lines = table.rows.map((row) =>
        [
            quote(row.code),
            quote(row.className),
            quote(row.substance),
            ...table.years.flatMap((year) => {
                const cell = row.byYear[year];
                return [
                    number(cell?.cutOff),
                    number(cell?.max),
                    number(cell?.min),
                ];
            }),
        ].join(";")
    );
    return `\uFEFF${[header, ...lines].join("\n")}`;
}
