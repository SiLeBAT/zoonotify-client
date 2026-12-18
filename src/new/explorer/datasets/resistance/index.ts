import i18n from "i18next";
import { DatasetDefinition } from "../../model";
import { buildResistanceZip, Column, COLUMNS } from "./csv";
import {
    loadResistanceOrganisms,
    loadResistanceSlice,
    peekResistanceSlice,
    RESISTANCE_LOOKUPS,
} from "./loader";
import { multiResistanceView } from "./multi";
import { ResistanceRow } from "./rows";
import { buildSubstancesCsv, buildSubstancesPng } from "./substances/exports";
import { SubstancesView } from "./substances/SubstancesView";
import { ResistanceTableView } from "./TableView";
import { AMR_LOGO } from "../../png";
import { buildChartPng } from "../prevalence/chart/png";
import {
    buildCombinations,
    hasSpecies,
    resolveCombination,
    resolveHighlights,
    rowsOfCombination,
    trendsOf,
    yearsOf,
} from "./trend/series";
import { ResistanceTrendView } from "./trend/TrendView";

/**
 * The Resistance dataset. Views #2039 (Trend), #2040 (Substances), #2041 (Multi-resistance) are
 * inserted BEFORE the table, in the urlState VIEWS order (trend, substances, multi-resistance,
 * table): tabs and the default view follow the order of this array.
 */
export const resistanceDataset: DatasetDefinition<ResistanceRow> = {
    id: "resistance",
    labelKey: "datasets.resistance",
    dimensions: [
        {
            key: "superCategorySampleOrigin",
            labelKey: "filters.superCategorySampleOrigin",
        },
        { key: "sampleOrigin", labelKey: "filters.sampleOrigin" },
        { key: "samplingStage", labelKey: "filters.samplingStage" },
        { key: "matrixGroup", labelKey: "filters.matrixGroup" },
        { key: "matrix", labelKey: "filters.matrix" },
        // Only Campylobacter and Enterococcus rows carry a species; the rail hides an empty list.
        { key: "species", labelKey: "filters.species" },
    ],
    lookups: RESISTANCE_LOOKUPS,
    views: [
        {
            id: "trend",
            labelKey: "views.trend",
            Component: ResistanceTrendView,
            buildCsv: ({ rows, state, language, organism }) => {
                const withSpecies = hasSpecies(rows);
                const current = resolveCombination(
                    state.combinations,
                    buildCombinations(rows, withSpecies)
                );
                const headers = Object.fromEntries(
                    COLUMNS.map((c) => [
                        c,
                        i18n.t(`new/Explorer:resistance.columns.${c}`, {
                            lng: language,
                        }),
                    ])
                ) as Record<Column, string>;
                return buildResistanceZip({
                    rows: current
                        ? rowsOfCombination(rows, current.key, withSpecies)
                        : [],
                    headers,
                    organismLabel: organism.label,
                    csvStem: "trend",
                    searchParameters: {
                        dataset: state.dataset,
                        view: state.view,
                        organism: organism.en,
                        combination: current?.key ?? null,
                        filters: state.filters,
                        yearFrom: state.yearFrom ?? null,
                        yearTo: state.yearTo ?? null,
                        language,
                        link: window.location.href,
                    },
                });
            },
            buildPng: (container, { rows, state, language, organism }) => {
                const withSpecies = hasSpecies(rows);
                const current = resolveCombination(
                    state.combinations,
                    buildCombinations(rows, withSpecies)
                );
                const trends = current
                    ? trendsOf(rows, current.key, withSpecies)
                    : [];
                const codes = resolveHighlights(state.substances, trends);
                const years = yearsOf(trends);
                const now = new Date();
                return buildChartPng(
                    container,
                    organism.en,
                    codes.map((code) => ({ label: code })),
                    {
                        title: `${organism.label} · ${current?.label ?? ""} · ${
                            years[0]
                        }–${years[years.length - 1]}`,
                        logo: AMR_LOGO,
                        generatedOn: i18n.t(
                            "new/Explorer:resistanceTrend.generatedOn",
                            {
                                lng: language,
                                date: now.toLocaleString(language, {
                                    dateStyle: "medium",
                                    timeStyle: "short",
                                }),
                            }
                        ),
                    },
                    now,
                    "resistance-trend"
                );
            },
        },
        {
            id: "substances",
            labelKey: "views.substances",
            Component: SubstancesView,
            buildCsv: buildSubstancesCsv,
            buildPng: buildSubstancesPng,
        },
        multiResistanceView,
        {
            id: "table",
            labelKey: "views.table",
            Component: ResistanceTableView,
            buildCsv: ({ rows, state, language, organism }) => {
                const headers = Object.fromEntries(
                    COLUMNS.map((c) => [
                        c,
                        i18n.t(`new/Explorer:resistance.columns.${c}`, {
                            lng: language,
                        }),
                    ])
                ) as Record<Column, string>;
                return buildResistanceZip({
                    rows,
                    headers,
                    organismLabel: organism.label,
                    searchParameters: {
                        dataset: state.dataset,
                        organism: organism.en,
                        filters: state.filters,
                        yearFrom: state.yearFrom ?? null,
                        yearTo: state.yearTo ?? null,
                        language,
                        link: window.location.href,
                    },
                });
            },
        },
    ],
    loadOrganisms: loadResistanceOrganisms,
    loadSlice: loadResistanceSlice,
    peekSlice: peekResistanceSlice,
    summaryKey: "summary.resistance",
};
