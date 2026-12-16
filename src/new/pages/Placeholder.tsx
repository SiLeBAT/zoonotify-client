import React, { ReactElement, useEffect } from "react";
import { Box, Link, Typography } from "@mui/material";
import { useT } from "../i18n/useT";

/** What every URL shows until a page for it is in BUILT_PAGES. */
export function Placeholder(): ReactElement {
    const { t, language } = useT("new/Placeholder");

    useEffect(() => {
        document.title = t("documentTitle");
    }, [t, language]);

    return (
        <Box sx={{ px: { xs: 2, md: "5vw" }, py: { xs: 4, md: 8 } }}>
            <Typography component="h1" variant="h1" gutterBottom>
                {t("title")}
            </Typography>
            <Typography paragraph>{t("text")}</Typography>
            <Link href={`/?lang=${language}`}>{t("currentLink")}</Link>
        </Box>
    );
}
