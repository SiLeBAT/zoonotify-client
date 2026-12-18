import React, { ReactElement, useEffect, useState } from "react";
import { Box, ButtonBase, Typography } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { useT } from "../i18n/useT";
import { Markdown } from "../markdown";
import { loadHowTo } from "./loader";

type Loaded =
    | { status: "loading" }
    | { status: "failed" }
    | { status: "ready"; text: string | null };

/** The "How to" disclosure (CMS `evaluation-information`); nothing when the CMS has no text. */
export function HowTo(): ReactElement | null {
    const { t, language } = useT("new/Evaluations");
    const [open, setOpen] = useState(false);
    const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });
    const lang = language === "en" ? "en" : "de";

    useEffect(() => {
        let current = true;
        setLoaded({ status: "loading" });
        loadHowTo(lang)
            .then((text) => current && setLoaded({ status: "ready", text }))
            .catch(() => current && setLoaded({ status: "failed" }));
        return () => {
            current = false;
        };
    }, [lang]);

    if (loaded.status === "ready" && loaded.text === null) return null;
    return (
        <Box
            sx={{
                border: "1px solid",
                borderColor: "divider",
                borderRadius: 1,
                px: 2,
            }}
        >
            <Typography component="h2" variant="subtitle1">
                <ButtonBase
                    onClick={() => setOpen(!open)}
                    aria-expanded={open}
                    aria-controls="zn-howto"
                    sx={{
                        width: "100%",
                        justifyContent: "space-between",
                        py: 1.25,
                        font: "inherit",
                    }}
                >
                    <span>{t("howTo.title")}</span>
                    <ExpandMoreIcon
                        aria-hidden="true"
                        sx={{ transform: open ? "rotate(180deg)" : "none" }}
                    />
                </ButtonBase>
            </Typography>
            {open && (
                <Box id="zn-howto" sx={{ pb: 2 }}>
                    {loaded.status === "ready" && (
                        <Markdown headingStart={3}>{loaded.text}</Markdown>
                    )}
                    {loaded.status === "loading" && (
                        <Typography role="status" color="text.secondary">
                            {t("howTo.loading")}
                        </Typography>
                    )}
                    {loaded.status === "failed" && (
                        <Typography role="alert">
                            {t("howTo.unavailable")}
                        </Typography>
                    )}
                </Box>
            )}
        </Box>
    );
}
