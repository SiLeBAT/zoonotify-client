/**
 * What an AMR graph shows, as text: the rows of its data download (#1971).
 * Both the CSV and the "Show as table" alternative are built from one of
 * these, so table, chart and download cannot disagree.
 */
export interface ChartTable {
    headers: string[];
    rows: string[][];
}

/** CSV text of a table; a field holding the separator, a quote or a newline is quoted. */
export function chartTableToCsv(table: ChartTable, sep: "," | ";"): string {
    const field = (s: string): string =>
        s.includes(sep) || s.includes('"') || s.includes("\n")
            ? `"${s.replace(/"/g, '""')}"`
            : s;
    return [table.headers, ...table.rows]
        .map((row) => row.map(field).join(sep))
        .join("\n");
}
