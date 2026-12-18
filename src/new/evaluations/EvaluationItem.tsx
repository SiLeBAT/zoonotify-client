import React, { ReactElement, useState } from "react";
import { Box, Button, ButtonBase, IconButton, Typography } from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { useT } from "../i18n/useT";
import { copyText } from "../explorer/download";
import { Markdown } from "../markdown";
import { DiagramDialog } from "./DiagramDialog";
import { Evaluation } from "./model";

interface EvaluationItemProps {
    evaluation: Evaluation;
    /** Said in the page's polite status line ("Titel kopiert"). */
    announce: (message: string) => void;
}

/** One evaluation: the title opens it; the copy button copies the title. */
export function EvaluationItem({
    evaluation,
    announce,
}: EvaluationItemProps): ReactElement {
    const { t } = useT("new/Evaluations");
    const [open, setOpen] = useState(false);
    const [viewer, setViewer] = useState(false);
    const panelId = `zn-eval-${evaluation.id}`;
    const buttonSx = { m: 0.5 };

    const copy = async (): Promise<void> => {
        announce(
            (await copyText(evaluation.title))
                ? t("card.copied")
                : t("card.copyFailed")
        );
    };

    return (
        <Box
            component="article"
            sx={{ borderBottom: "1px solid", borderColor: "divider" }}
        >
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                <Typography
                    component="h3"
                    variant="subtitle1"
                    sx={{ flex: 1, minWidth: 0 }}
                >
                    <ButtonBase
                        onClick={() => setOpen(!open)}
                        aria-expanded={open}
                        aria-controls={panelId}
                        sx={{
                            width: "100%",
                            justifyContent: "space-between",
                            textAlign: "left",
                            gap: 1,
                            py: 1.25,
                            font: "inherit",
                        }}
                    >
                        <span>{evaluation.title}</span>
                        <ExpandMoreIcon
                            aria-hidden="true"
                            sx={{
                                flex: "none",
                                transform: open ? "rotate(180deg)" : "none",
                            }}
                        />
                    </ButtonBase>
                </Typography>
                <IconButton
                    onClick={() => void copy()}
                    aria-label={t("card.copyTitle")}
                    title={t("card.copyTitle")}
                >
                    <ContentCopyIcon fontSize="small" />
                </IconButton>
            </Box>
            {open && (
                <Box
                    id={panelId}
                    role="region"
                    aria-label={evaluation.title}
                    sx={{
                        display: "grid",
                        gridTemplateColumns: {
                            xs: "minmax(0,1fr)",
                            md: "minmax(0,1fr) minmax(0,1fr)",
                        },
                        gap: 2,
                        pb: 2,
                    }}
                >
                    <Box>
                        <Markdown headingStart={4}>
                            {evaluation.description}
                        </Markdown>
                    </Box>
                    <Box>
                        <ButtonBase
                            onClick={() => setViewer(true)}
                            aria-haspopup="dialog"
                            aria-label={t("card.openDiagram")}
                            sx={{ width: "100%" }}
                        >
                            <Box
                                component="img"
                                src={evaluation.chartPath}
                                alt=""
                                loading="lazy"
                                sx={{ width: "100%", height: "auto" }}
                            />
                        </ButtonBase>
                        <Box
                            sx={{
                                display: "flex",
                                flexWrap: "wrap",
                                justifyContent: "center",
                                mt: 1,
                            }}
                        >
                            <Button
                                variant="contained"
                                component="a"
                                href={evaluation.dataPath}
                                download
                                sx={buttonSx}
                            >
                                {t("card.downloadData")}
                            </Button>
                            <Button
                                variant="contained"
                                component="a"
                                href={evaluation.chartPath}
                                download
                                sx={buttonSx}
                            >
                                {t("card.downloadGraph")}
                            </Button>
                        </Box>
                    </Box>
                </Box>
            )}
            {viewer && (
                <DiagramDialog
                    open={viewer}
                    title={evaluation.title}
                    src={evaluation.chartPath}
                    onClose={() => setViewer(false)}
                />
            )}
        </Box>
    );
}
