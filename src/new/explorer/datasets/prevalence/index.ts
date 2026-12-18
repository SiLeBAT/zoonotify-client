import { DatasetDefinition } from "../../model";
import { buildPrevalenceZip, CsvColumn, CSV_COLUMNS } from "./csv";
import {
    loadPrevalenceOrganisms,
    loadPrevalenceSlice,
    peekPrevalenceSlice,
    PREVALENCE_LOOKUPS,
} from "./loader";
import { PrevalenceRow } from "./rows";
import { PrevalenceChartView } from "./chart/ChartView";
import { PREVALENCE_LOGO } from "../../png";
import { buildChartPng } from "./chart/png";
import { buildSeries, resolvePicks, yearsOf } from "./chart/series";
import { PrevalenceTableView } from "./TableView";
import i18n from "i18next";

/**
 * The Prevalence dataset: how the shell loads it, which filters it has and which views it
 * offers. Tabs and the default view follow the order of `views` (VIEWS in urlState: chart, table).
 */
export const prevalenceDataset: DatasetDefinition<PrevalenceRow> = {
    id: "prevalence",
    labelKey: "datasets.prevalence",
    dimensions: [
        {
            key: "superCategorySampleOrigin",
            labelKey: "filters.superCategorySampleOrigin",
        },
        { key: "sampleOrigin", labelKey: "filters.sampleOrigin" },
        { key: "samplingStage", labelKey: "filters.samplingStage" },
        { key: "matrixGroup", labelKey: "filters.matrixGroup" },
        { key: "matrix", labelKey: "filters.matrix" },
    ],
    lookups: PREVALENCE_LOOKUPS,
    views: [
        {
            id: "chart",
            labelKey: "views.chart",
            Component: PrevalenceChartView,
            buildPng: (container, { rows, state, language, organism }) => {
                const picks = resolvePicks(
                    state.combinations,
                    buildSeries(rows)
                );
                const years = yearsOf(picks);
                const lng = { lng: language };
                const now = new Date();
                return buildChartPng(
                    container,
                    organism.en,
                    picks,
                    {
                        title: `${organism.label} · ${years[0]}–${
                            years[years.length - 1]
                        }`,
                        logo: PREVALENCE_LOGO,
                        generatedOn: i18n.t(
                            "new/Explorer:prevalence.chart.generatedOn",
                            {
                                ...lng,
                                date: now.toLocaleString(language, {
                                    dateStyle: "medium",
                                    timeStyle: "short",
                                }),
                            }
                        ),
                    },
                    now
                );
            },
        },
        {
            id: "table",
            labelKey: "views.table",
            Component: PrevalenceTableView,
            buildCsv: ({ rows, state, language, organism }) => {
                const t = (key: string): string =>
                    i18n.t(`new/Explorer:prevalence.columns.${key}`, {
                        lng: language,
                    });
                const headers = Object.fromEntries(
                    CSV_COLUMNS.map((c) => [c, t(c)])
                ) as Record<CsvColumn, string>;
                return buildPrevalenceZip({
                    rows,
                    headers,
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
    loadOrganisms: loadPrevalenceOrganisms,
    loadSlice: loadPrevalenceSlice,
    peekSlice: peekPrevalenceSlice,
    summaryKey: "summary.prevalence",
};
