import React, { ReactElement, useLayoutEffect, useRef } from "react";
import {
    Box,
    Button,
    ButtonGroup,
    Checkbox,
    FormControlLabel,
    FormGroup,
    Link,
    MenuItem,
    TextField,
    Typography,
} from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { useT } from "../../i18n/useT";
import { optionsFor, yearBounds } from "../filtering";
import { DatasetDefinition, OrganismOption, SliceRow } from "../model";
import {
    buildExplorerUrl,
    emptyExplorerState,
    ExplorerUrlState,
    FilterKey,
    Language,
} from "../urlState";
import { FilterInfo } from "../help/FilterInfo";
import { OrganismChips } from "./OrganismChips";

export interface FilterPanelProps {
    datasets: readonly DatasetDefinition[];
    dataset: DatasetDefinition;
    language: Language;
    state: ExplorerUrlState;
    update: (change: (s: ExplorerUrlState) => ExplorerUrlState) => void;
    organisms: OrganismOption[];
    organism: OrganismOption | undefined;
    /** The slice's rows; empty while it loads. */
    rows: SliceRow[];
    /** The slice is not here yet: the lists that wait for it are disabled. */
    loading: boolean;
    /** Filters the visitor changed, in the order they first did (shown first); "year" is the year range. */
    touched: readonly string[];
    onTouch: (key: string) => void;
    /** Clears the order (the reset link). */
    onResetOrder: () => void;
    /** Prefix for element ids (the panel can be on the page and in the phone filter page at once). */
    idPrefix: string;
}

/** Every filter and the year range back to "Alle"; organism, view and picks stay. */
export const resetFilters = (s: ExplorerUrlState): ExplorerUrlState => ({
    ...s,
    filters: emptyExplorerState(s.dataset).filters,
    yearFrom: undefined,
    yearTo: undefined,
});

/** Link to a dataset's first view, keeping nothing (a dataset has its own organisms and filters). */
const datasetTo = (
    dataset: DatasetDefinition,
    language: Language
): { pathname: string; search: string } => {
    const url = buildExplorerUrl({
        ...emptyExplorerState(dataset.id, dataset.views[0]?.id),
        lang: language,
    });
    return { pathname: url.pathname, search: url.search };
};

/**
 * The rail: dataset switch, organism chips, one checklist per filter with counts, the year range.
 * Rendered on the page from 900 px up and inside the full-screen filter page below.
 */
export function FilterPanel(props: FilterPanelProps): ReactElement {
    const {
        datasets,
        dataset,
        language,
        state,
        update,
        organisms,
        organism,
        rows,
        loading,
        touched,
        onTouch,
        onResetOrder,
        idPrefix,
    } = props;
    const { t } = useT("new/Explorer");
    const bounds = yearBounds(rows);
    const years = bounds
        ? Array.from(
              { length: bounds.max - bounds.min + 1 },
              (_, i) => bounds.min + i
          )
        : [];
    const from = state.yearFrom ?? bounds?.min;
    const to = state.yearTo ?? bounds?.max;

    // Moving a section reinserts its DOM node, which drops keyboard focus in some browsers:
    // remember the focused control and put focus back after the reorder.
    const root = useRef<HTMLDivElement>(null);
    const focused = useRef<HTMLElement | null>(null);
    useLayoutEffect(() => {
        const el = focused.current;
        if (
            el &&
            el.isConnected &&
            root.current?.contains(el) &&
            document.activeElement !== el &&
            (document.activeElement === document.body ||
                document.activeElement === null)
        )
            el.focus({ preventScroll: true });
    }, [touched]);

    const toggle = (key: FilterKey, value: string, on: boolean): void => {
        onTouch(key);
        update((s) => ({
            ...s,
            filters: {
                ...s.filters,
                [key]: on
                    ? [...s.filters[key], value]
                    : s.filters[key].filter((v) => v !== value),
            },
        }));
    };

    const setYears = (change: { yearFrom?: number; yearTo?: number }): void => {
        onTouch("year");
        update((s) => {
            const next = { ...s, ...change };
            if (
                next.yearFrom !== undefined &&
                next.yearTo !== undefined &&
                next.yearFrom > next.yearTo
            ) {
                // Moving one end past the other drags the other along.
                if ("yearFrom" in change) next.yearTo = next.yearFrom;
                else next.yearFrom = next.yearTo;
            }
            return next;
        });
    };

    const dimensionSections = dataset.dimensions.map(({ key, labelKey }) => {
        const options = optionsFor(rows, key, state);
        const headingId = `${idPrefix}-${key}`;
        if (options.length === 0 && !loading) return null;
        return (
            <Box key={key} component="section" aria-labelledby={headingId}>
                <FilterInfo
                    subject={key}
                    name={t(labelKey)}
                    id={`${headingId}-info`}
                >
                    <Typography
                        component="h3"
                        variant="subtitle2"
                        id={headingId}
                    >
                        {t(labelKey)}
                        {state.filters[key].length === 0 && (
                            <Typography
                                component="span"
                                variant="body2"
                                color="text.secondary"
                            >
                                {" · "}
                                {t("rail.all")}
                            </Typography>
                        )}
                    </Typography>
                </FilterInfo>
                <FormGroup
                    role="group"
                    aria-labelledby={headingId}
                    sx={{
                        maxHeight: 220,
                        overflowY: "auto",
                        flexWrap: "nowrap",
                        mt: 0.5,
                    }}
                >
                    {options.map((option) => (
                        <FormControlLabel
                            key={option.en}
                            disabled={loading}
                            sx={{ mr: 0 }}
                            control={
                                <Checkbox
                                    size="small"
                                    checked={state.filters[key].includes(
                                        option.en
                                    )}
                                    onChange={(e) =>
                                        toggle(key, option.en, e.target.checked)
                                    }
                                />
                            }
                            label={
                                <Box
                                    component="span"
                                    sx={{
                                        display: "flex",
                                        gap: 1,
                                        justifyContent: "space-between",
                                    }}
                                >
                                    <span>{option.label}</span>
                                    <Box
                                        component="span"
                                        sx={{
                                            color: "text.secondary",
                                            fontVariantNumeric: "tabular-nums",
                                        }}
                                    >
                                        {option.count}
                                    </Box>
                                </Box>
                            }
                        />
                    ))}
                </FormGroup>
            </Box>
        );
    });

    const yearsSection = (
        <Box
            key="year"
            component="section"
            aria-labelledby={`${idPrefix}-years`}
            sx={{ display: "grid", gap: 1 }}
        >
            <FilterInfo
                subject="years"
                name={t("rail.years")}
                id={`${idPrefix}-years-info`}
            >
                <Typography
                    component="h3"
                    variant="subtitle2"
                    id={`${idPrefix}-years`}
                >
                    {t("rail.years")}
                </Typography>
            </FilterInfo>
            <Box sx={{ display: "flex", gap: 1 }}>
                <TextField
                    select
                    size="small"
                    label={t("rail.from")}
                    value={from ?? ""}
                    disabled={loading || years.length === 0}
                    onChange={(e) =>
                        setYears({ yearFrom: Number(e.target.value) })
                    }
                    sx={{ flex: 1 }}
                >
                    {years.map((y) => (
                        <MenuItem key={y} value={y}>
                            {y}
                        </MenuItem>
                    ))}
                </TextField>
                <TextField
                    select
                    size="small"
                    label={t("rail.to")}
                    value={to ?? ""}
                    disabled={loading || years.length === 0}
                    onChange={(e) =>
                        setYears({ yearTo: Number(e.target.value) })
                    }
                    sx={{ flex: 1 }}
                >
                    {years.map((y) => (
                        <MenuItem key={y} value={y}>
                            {y}
                        </MenuItem>
                    ))}
                </TextField>
            </Box>
        </Box>
    );
    // Touched filters first, in the order they were touched; the rest keep their order.
    const sections: [string, ReactElement | null][] = [
        ...dataset.dimensions.map(
            ({ key }, i): [string, ReactElement | null] => [
                key,
                dimensionSections[i],
            ]
        ),
        ["year", yearsSection],
    ];
    const ordered = [
        ...touched.flatMap((key) => sections.filter(([k]) => k === key)),
        ...sections.filter(([k]) => !touched.includes(k)),
    ].map(([, node]) => node);

    return (
        <Box
            ref={root}
            onFocus={(e) => {
                focused.current = e.target as HTMLElement;
            }}
            sx={{ display: "grid", gap: 2.5 }}
        >
            <Box>
                <Typography
                    component="h2"
                    variant="subtitle2"
                    id={`${idPrefix}-dataset`}
                >
                    {t("rail.dataset")}
                </Typography>
                <ButtonGroup
                    size="small"
                    aria-labelledby={`${idPrefix}-dataset`}
                    sx={{ mt: 0.5 }}
                >
                    {datasets.map((d) => (
                        <Button
                            key={d.id}
                            component={RouterLink}
                            to={datasetTo(d, language)}
                            aria-current={
                                d.id === dataset.id ? "page" : undefined
                            }
                            variant={
                                d.id === dataset.id ? "contained" : "outlined"
                            }
                        >
                            {t(d.labelKey)}
                        </Button>
                    ))}
                </ButtonGroup>
            </Box>

            <OrganismChips
                options={organisms}
                selected={organism?.en}
                labelledBy={`${idPrefix}-organism`}
                heading={t("rail.organism")}
                onSelect={(en) => update((s) => ({ ...s, organism: en }))}
            />

            {loading && (
                <Typography variant="body2" color="text.secondary" role="note">
                    {t("rail.loadingOptions")}
                </Typography>
            )}

            {ordered}

            <Link
                component="button"
                type="button"
                underline="always"
                onClick={() => {
                    onResetOrder();
                    update(resetFilters);
                }}
                sx={{ justifySelf: "start" }}
            >
                {t("rail.reset")}
            </Link>
        </Box>
    );
}
