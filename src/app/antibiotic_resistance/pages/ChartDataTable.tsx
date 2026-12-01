import {
    Box,
    Button,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
} from "@mui/material";
import React, { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ChartTable } from "./chartTable";

interface ChartDataTableProps {
    table: ChartTable;
    /** Names the graph and its selection, as the chart's aria-label does. */
    caption: string;
}

/**
 * The text alternative of an AMR graph (#1971): a toggle that shows the
 * graph's data as a table. Its state is local and never enters the URL.
 */
export const ChartDataTable: React.FC<ChartDataTableProps> = ({
    table,
    caption,
}) => {
    const { t } = useTranslation(["Antibiotic"]);
    const [open, setOpen] = useState(false);
    const tableId = useId();

    return (
        <Box mt={1}>
            <Box display="flex" justifyContent="center">
                <Button
                    variant="outlined"
                    aria-expanded={open}
                    aria-controls={tableId}
                    onClick={() => setOpen((o) => !o)}
                    sx={{ color: "#003663", borderColor: "#003663" }}
                >
                    {open ? t("HIDE_TABLE") : t("SHOW_AS_TABLE")}
                </Button>
            </Box>
            {open && (
                <TableContainer id={tableId} sx={{ mt: 2, overflowX: "auto" }}>
                    <Table size="small" sx={{ captionSide: "top" }}>
                        <caption>{caption}</caption>
                        <TableHead>
                            <TableRow>
                                {table.headers.map((h) => (
                                    <TableCell key={h} scope="col">
                                        {h}
                                    </TableCell>
                                ))}
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {table.rows.map((row, i) => (
                                <TableRow key={i}>
                                    {row.map((cell, j) => (
                                        <TableCell key={j}>{cell}</TableCell>
                                    ))}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}
        </Box>
    );
};
