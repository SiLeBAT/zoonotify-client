import React, { ReactElement } from "react";
import {
    Box,
    Button,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import { compiler } from "markdown-to-jsx";
import { saveFile } from "../../explorer/download";
import { useT } from "../../i18n/useT";
import { Markdown } from "../../markdown";
import { CutOffTable, cutOffCsv, formatNumber } from "./cutOffs";

export type CutOffState =
    | { status: "loading" }
    | { status: "error" }
    | { status: "ready"; table: CutOffTable | undefined };

interface CutOffDialogProps {
    /** The term that opened the dialog (`table_id`), or null when closed. */
    termId: string | null;
    state: CutOffState;
    onClose: () => void;
}

/** CMS titles carry light Markdown (`_Escherichia coli_`). */
const inline = (text: string): ReactElement => (
    <>{compiler(text, { forceInline: true })}</>
);

/**
 * The AMR cut-off table of one organism: per substance its code, class and
 * name and, per year, cut-off, max and min. Full screen on phones; the table
 * scrolls inside the dialog, never the page.
 */
export function CutOffDialog({
    termId,
    state,
    onClose,
}: CutOffDialogProps): ReactElement {
    const { t, language } = useT("new/Methodology");
    const theme = useTheme();
    const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
    const table = state.status === "ready" ? state.table : undefined;
    const labels = {
        code: t("cutOffs.code"),
        className: t("cutOffs.className"),
        substance: t("cutOffs.substance"),
        cutOff: t("cutOffs.cutOff"),
        max: t("cutOffs.max"),
        min: t("cutOffs.min"),
    };

    const download = (): void => {
        if (!table) return;
        saveFile({
            filename: `cut-off-table-${table.id}.csv`,
            blob: new Blob([cutOffCsv(table, labels, language)], {
                type: "text/csv;charset=utf-8",
            }),
        });
    };

    return (
        <Dialog
            open={termId !== null}
            onClose={onClose}
            fullScreen={fullScreen}
            fullWidth
            maxWidth="lg"
            aria-labelledby="cutoff-title"
        >
            <DialogTitle id="cutoff-title">
                {table ? inline(table.title) : t("cutOffs.tableLabel")}
            </DialogTitle>
            <DialogContent dividers>
                {state.status === "loading" && (
                    <Box
                        role="status"
                        sx={{ display: "flex", gap: 1.5, alignItems: "center" }}
                    >
                        <CircularProgress size={20} aria-hidden="true" />
                        {t("cutOffs.loading")}
                    </Box>
                )}
                {state.status === "error" && (
                    <Typography role="alert">
                        {t("cutOffs.unavailable")}
                    </Typography>
                )}
                {state.status === "ready" && !table && (
                    <Typography role="alert">
                        {t("cutOffs.notFound")}
                    </Typography>
                )}
                {table && (
                    <>
                        <Markdown headingStart={3}>
                            {table.description}
                        </Markdown>
                        <Box
                            role="region"
                            tabIndex={0}
                            aria-label={t("cutOffs.tableLabel")}
                            sx={{ maxWidth: "100%", overflowX: "auto", mt: 2 }}
                        >
                            <Table size="small">
                                <TableHead>
                                    <TableRow>
                                        <TableCell scope="col" rowSpan={2}>
                                            {labels.code}
                                        </TableCell>
                                        <TableCell scope="col" rowSpan={2}>
                                            {labels.className}
                                        </TableCell>
                                        <TableCell scope="col" rowSpan={2}>
                                            {labels.substance}
                                        </TableCell>
                                        {table.years.map((year) => (
                                            <TableCell
                                                key={year}
                                                scope="colgroup"
                                                colSpan={3}
                                                align="center"
                                            >
                                                {year}
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                    <TableRow>
                                        {table.years.flatMap((year) =>
                                            (
                                                [
                                                    "cutOff",
                                                    "max",
                                                    "min",
                                                ] as const
                                            ).map((part) => (
                                                <TableCell
                                                    key={`${year}-${part}`}
                                                    scope="col"
                                                    align="right"
                                                >
                                                    {labels[part]}
                                                </TableCell>
                                            ))
                                        )}
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {table.rows.map((row) => (
                                        <TableRow key={row.code}>
                                            <TableCell
                                                component="th"
                                                scope="row"
                                            >
                                                {row.code}
                                            </TableCell>
                                            <TableCell>
                                                {row.className}
                                            </TableCell>
                                            <TableCell>
                                                {row.substance}
                                            </TableCell>
                                            {table.years.flatMap((year) => {
                                                const cell = row.byYear[year];
                                                return [
                                                    formatNumber(
                                                        cell?.cutOff,
                                                        language
                                                    ),
                                                    formatNumber(
                                                        cell?.max,
                                                        language
                                                    ),
                                                    formatNumber(
                                                        cell?.min,
                                                        language
                                                    ),
                                                ].map((text, index) => (
                                                    <TableCell
                                                        key={`${year}-${index}`}
                                                        align="right"
                                                    >
                                                        {text}
                                                    </TableCell>
                                                ));
                                            })}
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </Box>
                    </>
                )}
            </DialogContent>
            <DialogActions>
                {table && (
                    <Button onClick={download}>{t("cutOffs.download")}</Button>
                )}
                <Button onClick={onClose} variant="contained">
                    {t("cutOffs.close")}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
