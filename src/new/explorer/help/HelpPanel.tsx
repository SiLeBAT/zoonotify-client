import React, { ReactElement, useEffect, useState } from "react";
import { Box, Button, Link, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { useT } from "../../i18n/useT";
import { Markdown } from "../../markdown";
import { BuiltPagesContext } from "../../markdown/builtPagesContext";
import { Language } from "../urlState";
import { HELP_PANEL_ID, useHelp } from "./HelpContext";
import { loadMethodologyAnchor, methodologyTarget } from "./methodology";
import { HelpText, loadHelpText } from "./loadHelp";

type Loaded =
    | { status: "loading" }
    | { status: "failed" }
    | { status: "ready"; text: HelpText };

/**
 * The inline "?" panel under the tabs: the view's CMS text through the shared Markdown component,
 * ending in "Mehr in der Methodik →". Height-capped; it scrolls inside, which matters on phones.
 * Rendered only while open; the text is fetched on first open and then cached.
 */
export function HelpPanel(): ReactElement | null {
    const help = useHelp();
    const { t, language } = useT("new/Help");
    const { t: tExplorer } = useT("new/Explorer");
    const pages = React.useContext(BuiltPagesContext);
    const dataset = help?.dataset;
    const view = help?.view;
    const open = help?.open ?? false;
    const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });
    const [anchor, setAnchor] = useState<string>();

    useEffect(() => {
        if (!open || !dataset || !view) return undefined;
        let current = true;
        setLoaded({ status: "loading" });
        loadHelpText(dataset, view, language as Language)
            .then((text) => current && setLoaded({ status: "ready", text }))
            .catch(() => current && setLoaded({ status: "failed" }));
        return () => {
            current = false;
        };
    }, [open, dataset, view, language]);

    useEffect(() => {
        if (!open || !dataset || !view) return undefined;
        let current = true;
        setAnchor(undefined);
        loadMethodologyAnchor(dataset, view, language as Language)
            .then((found) => current && setAnchor(found))
            .catch(() => undefined);
        return () => {
            current = false;
        };
    }, [open, dataset, view, language]);

    if (!help || !open || !view) return null;
    const target = methodologyTarget(pages, anchor);
    const label = tExplorer(`views.${view}`);
    const text = loaded.status === "ready" ? loaded.text : undefined;
    const hasText = Boolean(text?.lead || text?.title || text?.body);

    return (
        <Box
            id={HELP_PANEL_ID}
            role="region"
            aria-label={t("panel", { view: label })}
            onKeyDown={(e) => {
                if (e.key === "Escape") {
                    e.stopPropagation();
                    help.hide();
                }
            }}
            sx={{
                border: "1px solid",
                borderColor: "divider",
                borderRadius: 1,
                bgcolor: "background.paper",
                display: "grid",
                gridTemplateRows: "minmax(0,1fr) auto",
            }}
        >
            <Box
                tabIndex={0}
                role="group"
                aria-label={t("text", { view: label })}
                sx={{
                    p: 2,
                    overflowY: "auto",
                    maxHeight: { xs: "45vh", sm: 360 },
                }}
            >
                {loaded.status === "loading" && (
                    <Typography role="status" color="text.secondary">
                        {t("loading")}
                    </Typography>
                )}
                {loaded.status === "failed" && (
                    <Typography role="status" color="text.secondary">
                        {t("failed")}
                    </Typography>
                )}
                {loaded.status === "ready" && !hasText && (
                    <Typography color="text.secondary">{t("none")}</Typography>
                )}
                {text?.lead && (
                    <Box sx={{ fontWeight: 600, mb: 1 }}>
                        <Markdown headingStart={4}>{text.lead}</Markdown>
                    </Box>
                )}
                {text?.title && (
                    <Typography component="h3" variant="subtitle1">
                        {text.title}
                    </Typography>
                )}
                {text?.body && (
                    <Markdown headingStart={4}>{text.body}</Markdown>
                )}
            </Box>
            <Box
                sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 1,
                    px: 2,
                    py: 1,
                    borderTop: "1px solid",
                    borderColor: "divider",
                }}
            >
                {target.internal ? (
                    <Link component={RouterLink} to={target.to}>
                        {t("methodology")}
                    </Link>
                ) : (
                    <Link href={target.href}>{t("methodology")}</Link>
                )}
                <Button size="small" onClick={() => help.hide()}>
                    {t("close")}
                </Button>
            </Box>
        </Box>
    );
}
