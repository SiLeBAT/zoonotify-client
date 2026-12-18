import React, {
    ReactElement,
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";
import { Box, Button, Link, Typography } from "@mui/material";
import { useHistory, useLocation } from "react-router-dom";
import { useT } from "../i18n/useT";
import { FilterDialog } from "../explorer/components/FilterDialog";
import {
    EmptyPane,
    ErrorPane,
    LoadingPane,
} from "../explorer/components/states";
import { useAfterDelay } from "../explorer/useDataset";
import { EvaluationItem } from "./EvaluationItem";
import { EvaluationsRail } from "./EvaluationsRail";
import { filterEvaluations, groupByDivision } from "./filtering";
import { HowTo } from "./HowTo";
import { loadEvaluations } from "./loader";
import { Evaluation, Selection } from "./model";
import { FILTER_KEYS, FilterKey, TOKENS } from "./tokens";
import {
    ALL,
    buildEvaluationsSearch,
    parseEvaluationsSearch,
} from "./urlState";

type Loaded =
    | { status: "loading" }
    | { status: "failed" }
    | { status: "ready"; rows: Evaluation[] };

const PLACEHOLDER_DELAY_MS = 300;
const visuallyHidden = {
    position: "absolute",
    width: "1px",
    height: "1px",
    overflow: "hidden",
    clip: "rect(0 0 0 0)",
} as const;

/** `/evaluations?division=...`: the published evaluations, filtered live by six coded filters. */
export function EvaluationsPage(): ReactElement {
    const { t, language } = useT("new/Evaluations");
    const lang = language === "en" ? "en" : "de";
    const location = useLocation();
    const history = useHistory();
    const { selection } = useMemo(
        () => parseEvaluationsSearch(location.search),
        [location.search]
    );
    const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });
    const [attempt, setAttempt] = useState(0);
    const [sheetOpen, setSheetOpen] = useState(false);
    const [status, setStatus] = useState("");

    useEffect(() => {
        let current = true;
        setLoaded({ status: "loading" });
        loadEvaluations(lang)
            .then((rows) => current && setLoaded({ status: "ready", rows }))
            .catch(() => current && setLoaded({ status: "failed" }));
        return () => {
            current = false;
        };
    }, [lang, attempt]);

    // Keep `lang` in the URL in step with the language (the layout's sync does the rest).
    const write = useCallback(
        (next: Selection): void => {
            history.replace({
                pathname: location.pathname,
                search: buildEvaluationsSearch(next, lang),
            });
        },
        [history, location.pathname, lang]
    );
    // Nothing selected means no restriction (as in the explorer's rail): unticking the last
    // value takes the filter back to "all" and says so.
    const onChange = (key: FilterKey, values: string[]): void => {
        const none = values.length === 0;
        setStatus(
            none ? t("rail.noneIsAll", { filter: t(`filters.${key}`) }) : ""
        );
        write({ ...selection, [key]: none ? [...TOKENS[key]] : values });
    };
    const onReset = (): void => {
        setStatus("");
        write(ALL);
    };

    const rows = loaded.status === "ready" ? loaded.rows : [];
    const shown = filterEvaluations(rows, selection);
    const groups = groupByDivision(shown, selection.division);
    const loading = loaded.status === "loading";
    const showPlaceholder = useAfterDelay(loading, PLACEHOLDER_DELAY_MS);
    const activeFilters = FILTER_KEYS.filter(
        (key) => selection[key].length < TOKENS[key].length
    ).length;

    const rail = (idPrefix: string): ReactElement => (
        <EvaluationsRail
            rows={rows}
            selection={selection}
            onChange={onChange}
            onReset={onReset}
            idPrefix={idPrefix}
        />
    );
    const filterLabel =
        activeFilters > 0
            ? t("phone.filterCount", { count: activeFilters })
            : t("phone.filter");

    return (
        <Box
            sx={{
                display: "grid",
                gridTemplateColumns: {
                    xs: "minmax(0,1fr)",
                    md: "290px minmax(0,1fr)",
                },
                gap: { xs: 2, md: 3 },
                px: { xs: 2, md: "2vw" },
                py: 2,
                pb: { xs: 10, sm: 2 },
                alignItems: "start",
            }}
        >
            <Box
                component="aside"
                aria-label={t("rail.label")}
                sx={{
                    display: { xs: "none", md: "block" },
                    position: "sticky",
                    top: 70,
                    maxHeight: "calc(100vh - 86px)",
                    overflowY: "auto",
                    pr: 1,
                }}
            >
                {rail("rail")}
            </Box>

            <Box
                sx={{
                    minWidth: 0,
                    display: "grid",
                    gridTemplateColumns: "minmax(0,1fr)",
                    gap: 1.5,
                }}
            >
                <Box component="header" sx={{ display: "grid", gap: 0.5 }}>
                    <Typography
                        component="h1"
                        variant="h1"
                        sx={{ fontSize: { xs: 22, sm: 28 } }}
                    >
                        {t("title")}
                    </Typography>
                    <Typography
                        role="status"
                        aria-live="polite"
                        color="text.secondary"
                        sx={{ minHeight: "1.5em" }}
                    >
                        {loaded.status === "ready"
                            ? t("summary", {
                                  count: shown.length,
                                  n: shown.length,
                              })
                            : ""}
                    </Typography>
                </Box>

                <Box sx={{ display: { xs: "none", sm: "block", md: "none" } }}>
                    <Link
                        component="button"
                        type="button"
                        underline="always"
                        onClick={() => setSheetOpen(true)}
                    >
                        {filterLabel}
                    </Link>
                </Box>

                <HowTo />

                {loaded.status === "failed" ? (
                    <ErrorPane onRetry={() => setAttempt(attempt + 1)} />
                ) : loading ? (
                    <Box sx={{ minHeight: 360 }}>
                        {showPlaceholder && <LoadingPane />}
                    </Box>
                ) : shown.length === 0 ? (
                    <EmptyPane onReset={onReset} />
                ) : (
                    groups.map((group) => (
                        <Box
                            key={group.division}
                            component="section"
                            aria-labelledby={`zn-division-${group.division}`}
                        >
                            <Typography
                                component="h2"
                                variant="h2"
                                id={`zn-division-${group.division}`}
                                sx={{ fontSize: 22, my: 1 }}
                            >
                                {t(`tokens.${group.division}`)}
                            </Typography>
                            {group.items.length === 0 ? (
                                <Typography color="text.secondary">
                                    {t("states.noRecords")}
                                </Typography>
                            ) : (
                                group.items.map((evaluation) => (
                                    <EvaluationItem
                                        key={evaluation.id}
                                        evaluation={evaluation}
                                        announce={setStatus}
                                    />
                                ))
                            )}
                        </Box>
                    ))
                )}
            </Box>

            <Box
                component="nav"
                aria-label={t("phone.bar")}
                sx={{
                    display: { xs: "grid", sm: "none" },
                    gap: 1,
                    position: "fixed",
                    left: 0,
                    right: 0,
                    bottom: 0,
                    zIndex: 38,
                    p: 1,
                    pb: "max(8px, env(safe-area-inset-bottom))",
                    bgcolor: "background.paper",
                    borderTop: "1px solid",
                    borderColor: "divider",
                }}
            >
                <Button variant="outlined" onClick={() => setSheetOpen(true)}>
                    {filterLabel}
                </Button>
            </Box>
            <FilterDialog
                open={sheetOpen}
                onClose={() => setSheetOpen(false)}
                resultCount={shown.length}
            >
                {rail("sheet")}
            </FilterDialog>
            <Box role="status" aria-live="polite" sx={visuallyHidden}>
                {status}
            </Box>
        </Box>
    );
}
