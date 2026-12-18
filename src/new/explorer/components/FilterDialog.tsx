import React, { ReactElement, ReactNode, useEffect } from "react";
import {
    Box,
    Button,
    Dialog,
    DialogContent,
    DialogTitle,
    useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useT } from "../../i18n/useT";
import { FilterPanel, FilterPanelProps } from "./FilterPanel";

interface FilterDialogProps {
    open: boolean;
    onClose: () => void;
    /** How many results the filters leave: the sticky button says so. */
    resultCount: number;
    /** The explorer's rail content. */
    panel?: Omit<FilterPanelProps, "idPrefix">;
    /** Another page's filters (evaluations): shown instead of the explorer's panel. */
    children?: ReactNode;
}

/**
 * The full-screen filter page (phones and tablets). Not mounted while closed, so it is out of
 * the tab order and the accessibility tree. "N Ergebnisse anzeigen" only closes it: the results
 * behind are already current.
 */
export function FilterDialog({
    open,
    onClose,
    resultCount,
    panel,
    children,
}: FilterDialogProps): ReactElement {
    const { t, language } = useT("new/Explorer");
    // From 900 px the rail is on the page: leave the filter page instead of covering it.
    const wide = useMediaQuery(useTheme().breakpoints.up("md"));
    useEffect(() => {
        if (wide && open) onClose();
    }, [wide, open, onClose]);
    return (
        <Dialog
            fullScreen
            open={open && !wide}
            onClose={onClose}
            aria-labelledby="zn-filter-title"
        >
            <DialogTitle
                id="zn-filter-title"
                sx={{
                    display: "flex",
                    alignItems: "center",
                    position: "sticky",
                    top: 0,
                    bgcolor: "background.paper",
                    zIndex: 1,
                    borderBottom: "1px solid",
                    borderColor: "divider",
                }}
            >
                <Box component="span" sx={{ flex: 1 }}>
                    {t("rail.label")}
                </Box>
                <Button onClick={onClose}>{t("phone.done")}</Button>
            </DialogTitle>
            <DialogContent sx={{ pt: 2 }}>
                {children ??
                    (panel && <FilterPanel {...panel} idPrefix="sheet" />)}
            </DialogContent>
            <Box
                sx={{
                    position: "sticky",
                    bottom: 0,
                    p: 1.5,
                    pb: "max(12px, env(safe-area-inset-bottom))",
                    bgcolor: "background.paper",
                    borderTop: "1px solid",
                    borderColor: "divider",
                }}
            >
                <Button fullWidth variant="contained" onClick={onClose}>
                    {t("phone.show", {
                        n: new Intl.NumberFormat(language).format(resultCount),
                    })}
                </Button>
            </Box>
        </Dialog>
    );
}
