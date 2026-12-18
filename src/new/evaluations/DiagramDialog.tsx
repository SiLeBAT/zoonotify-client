import React, { ReactElement } from "react";
import { Box, Button, Dialog, DialogContent, DialogTitle } from "@mui/material";
import { useT } from "../i18n/useT";

interface DiagramDialogProps {
    open: boolean;
    title: string;
    src: string;
    onClose: () => void;
}

/** The diagram in full size: a modal dialog (focus trapped, Escape and the button close it). */
export function DiagramDialog({
    open,
    title,
    src,
    onClose,
}: DiagramDialogProps): ReactElement {
    const { t } = useT("new/Evaluations");
    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth={false}
            aria-labelledby="zn-diagram-title"
            PaperProps={{ sx: { m: { xs: 1, md: 3 }, maxWidth: "96vw" } }}
        >
            <DialogTitle
                sx={{ display: "flex", gap: 2, alignItems: "flex-start" }}
            >
                <Box
                    component="span"
                    id="zn-diagram-title"
                    sx={{ flex: 1, fontSize: "1rem" }}
                >
                    {title}
                </Box>
                <Button onClick={onClose}>{t("card.closeDiagram")}</Button>
            </DialogTitle>
            <DialogContent>
                <Box
                    component="img"
                    src={src}
                    alt={title}
                    sx={{ display: "block", maxWidth: "100%", height: "auto" }}
                />
            </DialogContent>
        </Dialog>
    );
}
