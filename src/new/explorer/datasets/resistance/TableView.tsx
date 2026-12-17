import React, { ReactElement, useMemo, useState } from "react";
import { Box, ButtonBase } from "@mui/material";
import { useT } from "../../../i18n/useT";
import { ViewProps } from "../../model";
import { Column, COLUMNS, NUMERIC_COLUMNS, cellOf } from "./csv";
import { ResistanceRow } from "./rows";

const collator = new Intl.Collator(undefined, { numeric: true });

/** Sort rows by a column; empty cells last in either direction. Returns a new array. */
export function sortRows(
    rows: ResistanceRow[],
    column: Column,
    direction: "asc" | "desc",
    organismLabel = ""
): ResistanceRow[] {
    const sign = direction === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
        const x = cellOf(a, column, organismLabel);
        const y = cellOf(b, column, organismLabel);
        if (x === "" || y === "") return x === y ? 0 : x === "" ? 1 : -1;
        if (typeof x === "number" && typeof y === "number")
            return sign * (x - y);
        return sign * collator.compare(String(x), String(y));
    });
}

/** The columns the table shows: the organism is the page's heading, not a column. */
export const TABLE_COLUMNS: readonly Column[] = COLUMNS.filter(
    (c) => c !== "organism"
);

/** The Resistance Table: every column sortable, scrolling inside its own box. */
export function ResistanceTableView({
    rows,
    language,
    organism,
}: ViewProps<ResistanceRow>): ReactElement {
    const { t } = useT("new/Explorer");
    const [sort, setSort] = useState<{
        column: Column;
        direction: "asc" | "desc";
    }>({ column: "year", direction: "desc" });
    const sorted = useMemo(
        () => sortRows(rows, sort.column, sort.direction, organism.label),
        [rows, sort, organism.label]
    );
    const numbers = useMemo(
        () => new Intl.NumberFormat(language, { maximumFractionDigits: 2 }),
        [language]
    );
    const cell = (row: ResistanceRow, column: Column): string => {
        const value = cellOf(row, column, organism.label);
        if (typeof value !== "number") return value;
        return column === "year" ? String(value) : numbers.format(value);
    };

    return (
        <Box
            role="region"
            aria-label={t("resistance.tableLabel")}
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
                            const name = t(`resistance.columns.${column}`);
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
                                        aria-label={t("resistance.sortBy", {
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
