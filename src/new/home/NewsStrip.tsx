import React, { ReactElement } from "react";
import { Box, Typography } from "@mui/material";
import { useT } from "../i18n/useT";

const ITEMS = ["1", "2", "3"] as const;

/** Three placeholder items from the locale files (`news.*`); where real news comes from is decided later. */
export function NewsStrip(): ReactElement {
    const { t } = useT("new/Home");
    return (
        <Box
            component="section"
            aria-label={t("news.title")}
            sx={{ borderTop: 1, borderColor: "divider", pt: 2, mt: 3 }}
        >
            <Box
                component="ul"
                sx={{
                    listStyle: "none",
                    p: 0,
                    m: 0,
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "8px 24px",
                }}
            >
                {ITEMS.map((n) => (
                    <Typography
                        key={n}
                        component="li"
                        variant="body2"
                        color="text.secondary"
                    >
                        <Box
                            component="b"
                            sx={{ color: "text.primary", fontWeight: 500 }}
                        >
                            {t("news.badge")}
                        </Box>{" "}
                        {t(`news.${n}`)}
                    </Typography>
                ))}
            </Box>
        </Box>
    );
}
