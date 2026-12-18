import React, {
    ReactElement,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { Box, Link, Tab, Tabs, Typography } from "@mui/material";
import { Link as RouterLink, useHistory, useLocation } from "react-router-dom";
import { useT } from "../i18n/useT";
import { Placeholder } from "../pages/Placeholder";
import { ActiveChips } from "./components/ActiveChips";
import { HelpPanel } from "./help/HelpPanel";
import { HelpProvider } from "./help/HelpContext";
import { FilterDialog } from "./components/FilterDialog";
import { FilterPanel, resetFilters } from "./components/FilterPanel";
import { PhoneBar } from "./components/PhoneBar";
import {
    DroppedNotice,
    EmptyPane,
    ErrorPane,
    LoadingPane,
} from "./components/states";
import { Toolbar, ToolbarActions } from "./components/Toolbar";
import { BUILT_PAGES } from "../pages";
import { BUILT_DATASETS } from "./datasets";
import { copyText, saveFile } from "./download";
import { filterRows, yearBounds } from "./filtering";
import { useStableRows } from "./useStableRows";
import { DatasetDefinition, ExportFile, ViewProps } from "./model";
import { Dropped, normalizeState } from "./normalize";
import { MAX_PICKS } from "./pickCap";
import {
    buildExplorerUrl,
    displayName,
    ExplorerUrlState,
    historyActionFor,
    Language,
    parseExplorerUrl,
    Vocabulary,
    View,
} from "./urlState";
import { useAfterDelay, useDataset } from "./useDataset";
import { useDataUpdate } from "./useDataUpdate";

const PLACEHOLDER_DELAY_MS = 300;
const visuallyHidden = {
    position: "absolute",
    width: "1px",
    height: "1px",
    overflow: "hidden",
    clip: "rect(0 0 0 0)",
} as const;

/**
 * Datasets that are built: defined in BUILT_DATASETS AND routed in BUILT_PAGES (`explore/<id>`).
 * The router, the Daten menu, the dataset switch and the legacy translator all follow the pages
 * list. (Read at render time: pages.ts imports this file.)
 */
const builtDatasets = (): DatasetDefinition[] =>
    BUILT_DATASETS.filter((d) =>
        BUILT_PAGES.some((page) => page.path === `explore/${d.id}`)
    );

const PANEL_ID = "zn-view-panel";

/** `/explore/<dataset>/<view>`: the explorer for any built dataset (route entries in BUILT_PAGES). */
export function ExplorerPage(): ReactElement {
    const location = useLocation();
    const { language } = useT("new/Explorer");
    const parsed = useMemo(
        () => parseExplorerUrl(location.pathname, location.search),
        [location.pathname, location.search]
    );
    const dataset = builtDatasets().find((d) => d.id === parsed.state?.dataset);
    if (!parsed.state || !dataset) return <Placeholder />;
    return (
        <Explorer
            key={dataset.id}
            dataset={dataset}
            state={parsed.state}
            language={language === "en" ? "en" : "de"}
        />
    );
}

interface ExplorerProps {
    dataset: DatasetDefinition;
    state: ExplorerUrlState;
    language: Language;
}

function Explorer({ dataset, state, language }: ExplorerProps): ReactElement {
    const { t } = useT("new/Explorer");
    const history = useHistory();
    const updateDate = useDataUpdate();
    const [sheetOpen, setSheetOpen] = useState(false);
    const [notice, setNotice] = useState<Dropped[] | null>(null);
    const [toast, setToast] = useState("");
    // Filters the visitor changed, first touched first: the rail lists them at the top (session only).
    const [touched, setTouched] = useState<string[]>([]);
    // Another dataset has other filters: its rail starts in the default order.
    useEffect(() => setTouched([]), [state.dataset]);
    const viewRef = useRef<HTMLDivElement>(null);

    const { organisms, organism, organismUnknown, slice, retry } = useDataset(
        dataset,
        language,
        state.organism
    );
    const organismOptions =
        organisms.status === "ready" ? organisms.value.options : [];
    const vocabulary: Vocabulary =
        organisms.status === "ready" ? organisms.value.vocabulary : {};
    const sliceReady = slice.status === "ready" ? slice.value : null;
    // A slice for the organism the URL names; during a switch the old one is not shown.
    const current =
        sliceReady &&
        sliceReady.organism === organism?.en &&
        sliceReady.language === language
            ? sliceReady
            : null;
    const allRows = current?.rows ?? [];
    const bounds = yearBounds(allRows);

    const view = dataset.views.find((v) => v.id === state.view);

    // ---- URL writes: through the router, by the history rule -------------------------------
    const stateRef = useRef(state);
    stateRef.current = state;
    const boundsRef = useRef(bounds);
    boundsRef.current = bounds;

    const toUrl = useCallback(
        (next: ExplorerUrlState): { pathname: string; search: string } => {
            const b = boundsRef.current;
            const url = buildExplorerUrl(
                { ...next, lang: language },
                {
                    defaults: b
                        ? { yearFrom: b.min, yearTo: b.max }
                        : undefined,
                }
            );
            return { pathname: url.pathname, search: url.search };
        },
        [language]
    );

    const update = useCallback(
        (change: (s: ExplorerUrlState) => ExplorerUrlState): void => {
            const previous = stateRef.current;
            const next = change(previous);
            if (next === previous) return;
            history[historyActionFor(previous, next)](toUrl(next));
            stateRef.current = next;
        },
        [history, toUrl]
    );

    // ---- Make the URL fit what is there: view, organism, names, values with no rows ---------
    useEffect(() => {
        if (organisms.status !== "ready") return;
        let next = stateRef.current;
        const dropped: Dropped[] = [];
        if (!dataset.views.some((v) => v.id === next.view))
            next = { ...next, view: dataset.views[0].id };
        if (organism && next.organism !== organism.en) {
            if (organismUnknown && next.organism)
                dropped.push({ key: "microorganism", value: next.organism });
            next = { ...next, organism: organism.en };
        }
        if (current && next.organism === current.organism) {
            const normalized = normalizeState(
                next,
                vocabulary,
                current.rows,
                dataset.combinationDimensions
            );
            next = normalized.state;
            dropped.push(...normalized.dropped);
        }
        if (next !== stateRef.current) {
            history.replace(toUrl(next));
            stateRef.current = next;
        }
        if (dropped.length > 0) setNotice(dropped);
        // Runs when data arrives or the URL changes.
    }, [organisms, organism, organismUnknown, current, state]);

    // ---- What the page shows -----------------------------------------------------------------
    const filteredRows = useMemo(
        () => filterRows(allRows, state),
        [allRows, state]
    );
    // Views memoise on `rows`: a URL change that leaves the same rows must not look like new data.
    const rows = useStableRows(filteredRows);
    const loading = slice.status === "loading" || !current;
    const showPlaceholder = useAfterDelay(
        loading && slice.status !== "error" && organisms.status !== "error",
        PLACEHOLDER_DELAY_MS
    );
    const failed = organisms.status === "error" || slice.status === "error";
    const nf = useMemo(() => new Intl.NumberFormat(language), [language]);
    const years = yearBounds(rows);

    const summary =
        current && !failed
            ? [
                  t(dataset.summaryKey, {
                      count: rows.length,
                      n: nf.format(rows.length),
                  }),
                  years ? `${years.min}–${years.max}` : null,
              ]
                  .filter(Boolean)
                  .join(" · ")
            : "";

    const organismLabel =
        organism?.label ??
        (state.organism
            ? displayOrganism(vocabulary, state.organism, language)
            : "");

    useEffect(() => {
        document.title = [organismLabel, t(dataset.labelKey), "ZooNotify"]
            .filter(Boolean)
            .join(" · ");
    }, [organismLabel, dataset, t]);

    const activeFilters =
        Object.values(state.filters).reduce((n, l) => n + l.length, 0) +
        (state.yearFrom !== undefined || state.yearTo !== undefined ? 1 : 0);

    const viewProps: ViewProps | null =
        current && organism && view
            ? {
                  dataset,
                  language,
                  organism,
                  slice: current,
                  rows,
                  state,
                  update,
              }
            : null;

    const download = (build: () => Promise<ExportFile>): (() => void) => {
        return (): void => {
            const go = async (): Promise<void> => {
                try {
                    saveFile(await build());
                } catch {
                    setToast(t("toolbar.downloadFailed"));
                }
            };
            void go();
        };
    };
    const buildCsv = view?.buildCsv;
    const buildPng = view?.buildPng;
    const container = viewRef.current;
    const actions: ToolbarActions = {
        share: () => {
            const go = async (): Promise<void> => {
                const ok = await copyText(window.location.href);
                setToast(t(ok ? "toolbar.copied" : "toolbar.copyFailed"));
            };
            void go();
        },
        csv:
            viewProps && buildCsv
                ? download(() => buildCsv(viewProps))
                : undefined,
        png:
            viewProps && buildPng && container
                ? download(() => buildPng(container, viewProps))
                : undefined,
    };

    useEffect(() => {
        if (!toast) return undefined;
        const timer = setTimeout(() => setToast(""), 3200);
        return () => clearTimeout(timer);
    }, [toast]);

    const panel = {
        datasets: builtDatasets(),
        dataset,
        language,
        state,
        update,
        organisms: organismOptions,
        organism,
        rows: allRows,
        loading: loading || failed,
        touched,
        onTouch: (key: string) =>
            setTouched((order) =>
                order.includes(key) ? order : [...order, key]
            ),
        onResetOrder: () => setTouched([]),
    };

    const onReset = (): void => {
        setTouched([]);
        update(resetFilters);
    };
    const viewTo = (id: View): { pathname: string; search: string } =>
        toUrl({ ...state, view: id });

    return (
        <HelpProvider dataset={state.dataset} view={state.view}>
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
                    <FilterPanel {...panel} idPrefix="rail" />
                </Box>

                <Box
                    sx={{
                        minWidth: 0,
                        display: "grid",
                        gridTemplateColumns: "minmax(0,1fr)",
                        gap: 1.5,
                    }}
                >
                    {notice && (
                        <DroppedNotice
                            text={noticeText(
                                notice,
                                vocabulary,
                                language,
                                organismLabel,
                                t
                            )}
                            onDismiss={() => setNotice(null)}
                        />
                    )}

                    <Box component="header" sx={{ display: "grid", gap: 0.5 }}>
                        <Typography
                            component="h1"
                            variant="h1"
                            sx={{ fontSize: { xs: 22, sm: 28 } }}
                        >
                            {organismLabel || t("title")}
                        </Typography>
                        <Typography
                            role="status"
                            aria-live="polite"
                            color="text.secondary"
                            sx={{ minHeight: "1.5em" }}
                        >
                            {summary}
                        </Typography>
                        {updateDate && (
                            <Typography variant="body2" color="text.secondary">
                                {t("summary.updated", { date: updateDate })}
                            </Typography>
                        )}
                    </Box>

                    <Box
                        sx={{
                            display: { xs: "none", sm: "flex" },
                            flexWrap: "wrap",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 1,
                        }}
                    >
                        <Tabs
                            value={view?.id ?? false}
                            aria-label={t("tabs.label")}
                            sx={{ minHeight: 0 }}
                        >
                            {dataset.views.map((v) => (
                                <Tab
                                    key={v.id}
                                    id={`zn-tab-${v.id}`}
                                    value={v.id}
                                    label={t(v.labelKey)}
                                    component={RouterLink}
                                    to={viewTo(v.id)}
                                    aria-controls={PANEL_ID}
                                />
                            ))}
                        </Tabs>
                        <Box sx={{ display: { xs: "none", md: "block" } }} />
                        <Link
                            component="button"
                            type="button"
                            underline="always"
                            onClick={() => setSheetOpen(true)}
                            sx={{ display: { xs: "inline", md: "none" } }}
                        >
                            {activeFilters > 0
                                ? t("phone.filterCount", {
                                      count: activeFilters,
                                  })
                                : t("phone.filter")}
                        </Link>
                        <Toolbar actions={actions} />
                    </Box>

                    <HelpPanel />

                    <ActiveChips
                        dataset={dataset}
                        state={state}
                        vocabulary={vocabulary}
                        language={language}
                        update={update}
                    />

                    <Box
                        ref={viewRef}
                        id={PANEL_ID}
                        role="tabpanel"
                        aria-labelledby={view ? `zn-tab-${view.id}` : undefined}
                        sx={{ minHeight: loading || failed ? 360 : undefined }}
                    >
                        {failed ? (
                            <ErrorPane onRetry={retry} />
                        ) : loading ? (
                            showPlaceholder ? (
                                <LoadingPane />
                            ) : null
                        ) : rows.length === 0 ? (
                            <EmptyPane onReset={onReset} />
                        ) : viewProps && view ? (
                            <view.Component {...viewProps} />
                        ) : null}
                    </Box>
                </Box>

                <PhoneBar
                    views={dataset.views}
                    view={state.view}
                    activeFilters={activeFilters}
                    onOpenFilter={() => setSheetOpen(true)}
                    onView={(id) => update((s) => ({ ...s, view: id }))}
                    actions={actions}
                />
                <FilterDialog
                    open={sheetOpen}
                    onClose={() => setSheetOpen(false)}
                    resultCount={rows.length}
                    panel={panel}
                />
                <Box
                    role="status"
                    aria-live="polite"
                    sx={
                        toast
                            ? {
                                  position: "fixed",
                                  left: "50%",
                                  transform: "translateX(-50%)",
                                  bottom: { xs: 72, sm: 24 },
                                  zIndex: 60,
                                  bgcolor: "text.primary",
                                  color: "background.paper",
                                  px: 2,
                                  py: 1,
                                  borderRadius: 1,
                              }
                            : visuallyHidden
                    }
                >
                    {toast}
                </Box>
            </Box>
        </HelpProvider>
    );
}

function displayOrganism(
    vocabulary: Vocabulary,
    name: string,
    language: Language
): string {
    return displayName(vocabulary, "microorganism", name, language) ?? name;
}

/** "Matrix „X“, Probenahmestufe „Y“ und 2 weitere", capped at three names. */
function noticeText(
    dropped: Dropped[],
    vocabulary: Vocabulary,
    language: Language,
    organism: string,
    t: (key: string, options?: Record<string, string | number>) => string
): string {
    const name = ({ key, value }: Dropped): string => {
        if (key === "year")
            return t("active.years", {
                from: value.split("-")[0],
                to: value.split("-")[1],
            });
        if (key === "microorganism") return `„${value}“`;
        const plain =
            key === "combination" ||
            key === "hideCombination" ||
            key === "substance";
        const shown = plain
            ? value
            : displayName(vocabulary, key, value, language) ?? value;
        return `${plain ? "" : `${t(`filters.${key}`)} `}„${shown}“`;
    };
    const list = (entries: Dropped[]): string => {
        const named = entries.map(name);
        const more =
            named.length > 3
                ? ` ${t("states.droppedMore", { count: named.length - 3 })}`
                : "";
        return `${named.slice(0, 3).join(", ")}${more}`;
    };
    // Picks over the cap exist in the data: say they were not shown, not that there is no data.
    const capped = dropped.filter((d) => "capped" in d);
    const gone = dropped.filter((d) => !("capped" in d));
    const parts: string[] = [];
    if (gone.length > 0)
        parts.push(t("states.dropped", { organism, items: list(gone) }));
    if (capped.length > 0)
        parts.push(
            t("states.capped", {
                max: MAX_PICKS,
                what: t(`states.pickNoun.${capped[0].key}`),
                items: list(capped),
            })
        );
    return parts.join(" ");
}
