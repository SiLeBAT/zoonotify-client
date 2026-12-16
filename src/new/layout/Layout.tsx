import React, { ReactElement, ReactNode, useEffect } from "react";
import { Box, Link } from "@mui/material";
import { useT } from "../i18n/useT";
import { useLanguageUrlSync } from "../../app/shared/seo/useLanguageUrlSync";
import { BuiltPage } from "../pages";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { OutageNotice } from "../shell/OutageNotice";
import { useNewSeo } from "../shell/seo";

export const MAIN_ID = "zn-main";

interface LayoutProps {
    pages: readonly BuiltPage[];
    children: ReactNode;
}

/**
 * Header, page, footer. Mounted once inside the router: it owns the
 * language <-> URL sync (`?lang=`, shared with the current frontend) and
 * mirrors the language onto <html lang>.
 */
export function Layout({ pages, children }: LayoutProps): ReactElement {
    const { t, language } = useT("new/Layout");
    useLanguageUrlSync();
    useNewSeo(pages);

    useEffect(() => {
        document.documentElement.lang = language;
    }, [language]);

    return (
        <Box
            sx={{
                minHeight: "100vh",
                display: "flex",
                flexDirection: "column",
            }}
        >
            <Link
                href={`#${MAIN_ID}`}
                sx={{
                    position: "absolute",
                    left: 8,
                    top: -100,
                    zIndex: "tooltip",
                    bgcolor: "background.paper",
                    p: 1,
                    "&:focus": { top: 8 },
                }}
            >
                {t("skipToContent")}
            </Link>
            <Header pages={pages} />
            <OutageNotice />
            <Box component="main" id={MAIN_ID} tabIndex={-1} sx={{ flex: 1 }}>
                {children}
            </Box>
            <Footer />
        </Box>
    );
}
