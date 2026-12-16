import React, { ReactElement } from "react";
import { Box, Link } from "@mui/material";
import { useT } from "../i18n/useT";
import { tokens } from "../theme/theme";

/**
 * The footer: in the page flow (never fixed), a row on wide screens and a
 * stack on phones. It lists only what exists; more links are added as their
 * pages are built.
 */
export function Footer(): ReactElement {
    const { t } = useT("new/Layout");
    return (
        <Box
            component="footer"
            aria-label={t("footer.label")}
            sx={{
                borderTop: 1,
                borderColor: "divider",
                bgcolor: tokens.panel,
                px: { xs: 2, md: "5vw" },
                py: 2.5,
                fontSize: 13,
                display: "flex",
                flexWrap: "wrap",
                flexDirection: { xs: "column", sm: "row" },
                gap: { xs: 1.5, sm: "8px 22px" },
            }}
        >
            <Link href="https://www.bfr.bund.de" color="text.secondary">
                {t("footer.bfr")}
            </Link>
        </Box>
    );
}
