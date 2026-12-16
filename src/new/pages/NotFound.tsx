import React, { ReactElement } from "react";
import { Box, Button, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { useT } from "../i18n/useT";

/** What every URL that is neither built nor the root shows. */
export function NotFound(): ReactElement {
    const { t } = useT("new/NotFound");
    return (
        <Box sx={{ px: { xs: 2, md: "5vw" }, py: { xs: 4, md: 8 } }}>
            <Typography component="h1" variant="h1" gutterBottom>
                {t("title")}
            </Typography>
            <Typography paragraph>{t("text")}</Typography>
            <Button component={RouterLink} to="/" variant="contained">
                {t("home")}
            </Button>
        </Box>
    );
}
