import React, { ReactElement, useMemo, useState } from "react";
import { Box, ButtonBase } from "@mui/material";
import { useT } from "../../../i18n/useT";
import { ViewProps } from "../../model";
import { CsvColumn, cellOf } from "./csv";
import { PrevalenceRow } from "./rows";

const NUMERIC_COLUMNS: readonly CsvColumn[] = [
    "year",
    "samples",
    "positives",
    "percentPositive",
    "ciMin",
    "ciMax",
];

/** The table's columns, in the order the spec lists them. */
export const TABLE_COLUMNS: readonly CsvColumn[] = [
    "year",
    "organism",
    "sampleOrigin",
    "superCategorySampleOrigin",
    "samplingStage",
    "matrixGroup",
    "matrix",
    "samples",
    "positives",
    "percentPositive",
    "ciMin",
    "ciMax",
];

const collator = new Intl.Collator(undefined, { numeric: true });

/** Sort rows by a column; empty cells last in either direction. Returns a new array. */
export function sortRows(
    rows: PrevalenceRow[],
    column: CsvColumn,
    direction: "asc" | "desc"
): PrevalenceRow[] {
    const sign = direction === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
        const x = cellOf(a, column);
        const y = cellOf(b, column);
        if (x === "" || y === "") return x === y ? 0 : x === "" ? 1 : -1;
        if (typeof x === "number" && typeof y === "number")
            return sign * (x - y);
        return sign * collator.compare(String(x), String(y));
    });
}

/** The prevalence table: every column sortable, scrolling inside its own box. */
export function PrevalenceTableView({
    rows,
    language,
}: ViewProps<PrevalenceRow>): ReactElement {
    const { t } = useT("new/Explorer");
    const [sort, setSort] = useState<{
        column: CsvColumn;
        direction: "asc" | "desc";
    }>({ column: "year", direction: "desc" });
    const sorted = useMemo(
        () => sortRows(rows, sort.column, sort.direction),
        [rows, sort]
    );
    const numbers = useMemo(
        () =>
            new Intl.NumberFormat(language, {
                maximumFractionDigits: 2,
            }),
        [language]
    );
    const cell = (row: PrevalenceRow, column: CsvColumn): string => {
        const value = cellOf(row, column);
        if (typeof value !== "number") return value;
        return column === "year" ? String(value) : numbers.format(value);
    };

    return (
        <Box
            role="region"
            aria-label={t("prevalence.tableLabel")}
            tabIndex={0}
            sx={{
                overflow: "auto",
                maxHeight: "70vh",
                border: "1px solid",
                borderColor: "divider",
                borderRadius: 1,
            }}
        >
            <Box
                component="table"
                sx={{
                    borderCollapse: "collapse",
                    width: "100%",
                    fontSize: 14,
                    "& th, & td": {
                        px: 1.5,
                        py: 0.75,
                        textAlign: "left",
                        whiteSpace: "nowrap",
                        borderBottom: "1px solid",
                        borderColor: "divider",
                    },
                    "& th": {
                        position: "sticky",
                        top: 0,
                        bgcolor: "background.paper",
                        zIndex: 1,
                    },
                    "& .num": {
                        textAlign: "right",
                        fontVariantNumeric: "tabular-nums",
                    },
                }}
            >
                <thead>
                    <tr>
                        {TABLE_COLUMNS.map((column) => {
                            const active = sort.column === column;
                            const name = t(`prevalence.columns.${column}`);
                            return (
                                <th
                                    key={column}
                                    scope="col"
                                    className={
                                        NUMERIC_COLUMNS.includes(column)
                                            ? "num"
                                            : undefined
                                    }
                                    aria-sort={
                                        active
                                            ? sort.direction === "asc"
                                                ? "ascending"
                                                : "descending"
                                            : "none"
                                    }
                                >
                                    <ButtonBase
                                        aria-label={t("prevalence.sortBy", {
                                            column: name,
                                        })}
                                        onClick={() =>
                                            setSort({
                                                column,
                                                direction:
                                                    active &&
                                                    sort.direction === "asc"
                                                        ? "desc"
                                                        : "asc",
                                            })
                                        }
                                        sx={{
                                            font: "inherit",
                                            fontWeight: 700,
                                        }}
                                    >
                                        {name}
                                        {active
                                            ? sort.direction === "asc"
                                                ? " ▲"
                                                : " ▼"
                                            : ""}
                                    </ButtonBase>
                                </th>
                            );
                        })}
                    </tr>
                </thead>
                <tbody>
                    {sorted.map((row) => (
                        <tr key={row.id}>
                            {TABLE_COLUMNS.map((column) => (
                                <td
                                    key={column}
                                    className={
                                        NUMERIC_COLUMNS.includes(column)
                                            ? "num"
                                            : undefined
                                    }
                                >
                                    {cell(row, column)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </Box>
        </Box>
    );
}
