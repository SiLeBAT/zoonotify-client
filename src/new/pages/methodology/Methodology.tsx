import React, {
    ReactElement,
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";
import { useHistory, useLocation } from "react-router-dom";
import { Box, ButtonBase, Link, Typography } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { useT } from "../../i18n/useT";
import { Markdown } from "../../markdown";
import { CutOffDialog, CutOffState } from "./CutOffDialog";
import { fetchCutOffTables, fetchExplanations } from "./cmsData";
import { CutOffTable } from "./cutOffs";
import { buildSections, ExplanationEntry } from "./sections";

/** Height of the sticky header (px); the index sticks right below it. */
const HEADER_HEIGHT = 54;
/** Height of the phone's chip row (px). */
const CHIP_ROW_HEIGHT = 52;

type Loaded<T> = { language: string; value: T };

const decode = (hash: string): string => {
    const raw = hash.replace(/^#/, "");
    try {
        return decodeURIComponent(raw);
    } catch {
        return raw;
    }
};

/**
 * Methodology: the CMS `explanations` by section. Each entry is a collapsible
 * block reachable by `#anchor` (the hash is the source of truth: opening an
 * entry sets it, closing removes it, the query stays). Terms in the text open
 * the AMR cut-off table in a dialog.
 */
export function Methodology(): ReactElement {
    const { t, language } = useT("new/Methodology");
    const location = useLocation();
    const history = useHistory();
    const [explanations, setExplanations] =
        useState<Loaded<ExplanationEntry[] | undefined>>();
    const [tables, setTables] =
        useState<Loaded<Record<string, CutOffTable> | undefined | "loading">>();
    const [term, setTerm] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        fetchExplanations(language)
            .then((value) => {
                if (active) setExplanations({ language, value });
                return undefined;
            })
            .catch(() => undefined);
        return () => {
            active = false;
        };
    }, [language]);

    const settled = explanations?.language === language;
    const entries = settled ? explanations?.value : undefined;
    const sections = useMemo(() => buildSections(entries ?? []), [entries]);
    const active = decode(location.hash);

    // Scroll to the entry the hash names, once it is on the page.
    useEffect(() => {
        if (!active || !settled) return;
        document.getElementById(active)?.scrollIntoView({ block: "start" });
    }, [active, settled, sections]);

    const open = useCallback(
        (anchor: string): void => {
            history.push({
                pathname: location.pathname,
                search: location.search,
                hash: `#${anchor}`,
            });
        },
        [history, location.pathname, location.search]
    );
    const close = useCallback((): void => {
        history.replace({
            pathname: location.pathname,
            search: location.search,
        });
    }, [history, location.pathname, location.search]);

    const openTerm = useCallback(
        (id: string): void => {
            setTerm(id);
            if (tables?.language === language) return;
            setTables({ language, value: "loading" });
            fetchCutOffTables(language)
                .then((value) => {
                    setTables((current) =>
                        current?.language === language
                            ? { language, value }
                            : current
                    );
                    return undefined;
                })
                .catch(() => undefined);
        },
        [tables?.language, language]
    );

    let cutOffs: CutOffState = { status: "loading" };
    if (tables?.language === language && tables.value !== "loading") {
        cutOffs = tables.value
            ? { status: "ready", table: tables.value[term ?? ""] }
            : { status: "error" };
    }

    return (
        <Box
            sx={{
                px: { xs: 2, md: "5vw" },
                py: { xs: 3, md: 5 },
                maxWidth: 1240,
                mx: "auto",
            }}
        >
            <Typography component="h1" variant="h1" gutterBottom>
                {t("title")}
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 3 }}>
                {t("intro")}
            </Typography>
            {!settled && (
                <Typography role="status" color="text.secondary">
                    {t("loading")}
                </Typography>
            )}
            {settled && entries === undefined && (
                <Typography role="alert">{t("loadError")}</Typography>
            )}
            {settled && entries !== undefined && sections.length === 0 && (
                <Typography role="status">{t("empty")}</Typography>
            )}
            {sections.length > 0 && (
                <Box
                    sx={{
                        display: { md: "grid" },
                        gridTemplateColumns: "230px minmax(0, 1fr)",
                        columnGap: 5,
                        alignItems: "start",
                    }}
                >
                    <Box
                        component="nav"
                        aria-label={t("index")}
                        sx={{
                            position: "sticky",
                            top: HEADER_HEIGHT,
                            zIndex: 2,
                            bgcolor: "background.paper",
                            borderBottom: { xs: 1, md: 0 },
                            borderColor: "divider",
                            mx: { xs: -2, md: 0 },
                            px: { xs: 2, md: 0 },
                            py: { xs: 1, md: 0 },
                            mb: { xs: 2, md: 0 },
                            mt: { md: 1 },
                            "@media (min-width:900px)": {
                                top: HEADER_HEIGHT + 16,
                                maxHeight: `calc(100vh - ${
                                    HEADER_HEIGHT + 32
                                }px)`,
                                overflowY: "auto",
                            },
                        }}
                    >
                        <Box
                            component="ul"
                            sx={{
                                listStyle: "none",
                                m: 0,
                                p: 0,
                                display: "flex",
                                flexDirection: { xs: "row", md: "column" },
                                flexWrap: "nowrap",
                                gap: { xs: 1, md: 0 },
                                overflowX: { xs: "auto", md: "visible" },
                            }}
                        >
                            {sections.map((section) =>
                                section.entries.map((entry, index) => (
                                    <Box
                                        component="li"
                                        key={entry.anchor}
                                        sx={{ flex: "none" }}
                                    >
                                        {index === 0 && (
                                            <Typography
                                                variant="overline"
                                                color="text.secondary"
                                                sx={{
                                                    display: {
                                                        xs: "none",
                                                        md: "block",
                                                    },
                                                    mt: 1.5,
                                                    lineHeight: 1.6,
                                                }}
                                            >
                                                {t(`sections.${section.code}`)}
                                            </Typography>
                                        )}
                                        <Link
                                            href={`#${entry.anchor}`}
                                            underline="hover"
                                            aria-current={
                                                active === entry.anchor
                                                    ? "location"
                                                    : undefined
                                            }
                                            onClick={(event) => {
                                                event.preventDefault();
                                                if (active === entry.anchor) {
                                                    document
                                                        .getElementById(
                                                            entry.anchor
                                                        )
                                                        ?.scrollIntoView({
                                                            block: "start",
                                                        });
                                                } else {
                                                    open(entry.anchor);
                                                }
                                            }}
                                            sx={{
                                                display: "block",
                                                py: { xs: 0.75, md: 0.5 },
                                                px: { xs: 1.5, md: 0 },
                                                borderRadius: { xs: 4, md: 0 },
                                                border: { xs: 1, md: 0 },
                                                borderColor: "divider",
                                                whiteSpace: {
                                                    xs: "nowrap",
                                                    md: "normal",
                                                },
                                                fontSize: "0.9rem",
                                                fontWeight:
                                                    active === entry.anchor
                                                        ? 700
                                                        : 400,
                                            }}
                                        >
                                            {entry.title}
                                        </Link>
                                    </Box>
                                ))
                            )}
                        </Box>
                    </Box>
                    <Box>
                        {sections.map((section) => (
                            <Box
                                component="section"
                                key={section.code}
                                aria-labelledby={`methodology-${section.code}`}
                                sx={{ mb: 4 }}
                            >
                                <Typography
                                    component="h2"
                                    variant="h5"
                                    id={`methodology-${section.code}`}
                                    sx={{
                                        pt: 2,
                                        mb: 1,
                                        borderTop: 2,
                                        borderColor: "primary.main",
                                        fontWeight: 700,
                                    }}
                                >
                                    {t(`sections.${section.code}`)}
                                </Typography>
                                {section.entries.map((entry) => {
                                    const isOpen = active === entry.anchor;
                                    return (
                                        <Box
                                            key={entry.anchor}
                                            id={entry.anchor}
                                            sx={{
                                                borderBottom: 1,
                                                borderColor: "divider",
                                                scrollMarginTop: {
                                                    xs:
                                                        HEADER_HEIGHT +
                                                        CHIP_ROW_HEIGHT,
                                                    md: HEADER_HEIGHT + 8,
                                                },
                                            }}
                                        >
                                            <Typography
                                                component="h3"
                                                variant="h6"
                                            >
                                                <ButtonBase
                                                    id={`${entry.anchor}-button`}
                                                    aria-expanded={isOpen}
                                                    aria-controls={`${entry.anchor}-panel`}
                                                    onClick={
                                                        isOpen
                                                            ? close
                                                            : () =>
                                                                  open(
                                                                      entry.anchor
                                                                  )
                                                    }
                                                    sx={{
                                                        width: "100%",
                                                        justifyContent:
                                                            "space-between",
                                                        textAlign: "left",
                                                        py: 1.5,
                                                        font: "inherit",
                                                        fontWeight: 600,
                                                        gap: 1,
                                                    }}
                                                >
                                                    {entry.title}
                                                    <ExpandMoreIcon
                                                        aria-hidden="true"
                                                        sx={{
                                                            transform: isOpen
                                                                ? "rotate(180deg)"
                                                                : "none",
                                                        }}
                                                    />
                                                </ButtonBase>
                                            </Typography>
                                            {isOpen && (
                                                <Box
                                                    id={`${entry.anchor}-panel`}
                                                    role="region"
                                                    aria-labelledby={`${entry.anchor}-button`}
                                                    sx={{ pb: 2 }}
                                                >
                                                    <Markdown
                                                        headingStart={4}
                                                        onTerm={openTerm}
                                                    >
                                                        {entry.description}
                                                    </Markdown>
                                                </Box>
                                            )}
                                        </Box>
                                    );
                                })}
                            </Box>
                        ))}
                    </Box>
                </Box>
            )}
            <CutOffDialog
                termId={term}
                state={cutOffs}
                onClose={() => setTerm(null)}
            />
        </Box>
    );
}
