import i18n from "i18next";
import { DatasetDefinition, ViewProps } from "../../model";
import { typingKind } from "./chartData";
import { chartSvgProps } from "./chartProps";
import { buildTypingZip, CSV_COLUMNS, CsvColumn } from "./csv";
import { buildTypingPng } from "./chartPng";
import { subtypeName } from "./labels";
import {
    loadTypingOrganisms,
    loadTypingSlice,
    peekTypingSlice,
    TYPING_LOOKUPS,
} from "./loader";
import { buildChartModel, buildTableModel, figures } from "./models";
import { TypingRow } from "./rows";
import { TypingChartView } from "./TypingChartView";
import { TypingTableView } from "./TypingTableView";
import { COMBINATION_DIMENSIONS } from "../../urlState";

/** `new/Explorer` translator for the language of the view (the toolbar can be used after a switch). */
const translator =
    (language: string) =>
    (key: string, options?: Record<string, string | number>): string =>
        i18n.t(`new/Explorer:${key}`, { lng: language, ...options }) as string;

const searchParameters = (
    { state, organism, language }: ViewProps<TypingRow>,
    year?: number
): Record<string, unknown> => ({
    dataset: state.dataset,
    organism: organism.en,
    filters: state.filters,
    yearFrom: state.yearFrom ?? null,
    yearTo: state.yearTo ?? null,
    year: year ?? null,
    language,
    link: window.location.href,
});

/**
 * The Typing dataset: a 100 % stacked bar per combination for one year (Chart) and the same
 * numbers as a table. Its combinations are sample origin, matrix and sampling stage; super-
 * category and matrix group are rail filters only.
 */
export const typingDataset: DatasetDefinition<TypingRow> = {
    id: "typing",
    labelKey: "datasets.typing",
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
    combinationDimensions: COMBINATION_DIMENSIONS.filter(
        (d) => d === "sampleOrigin" || d === "samplingStage" || d === "matrix"
    ),
    lookups: TYPING_LOOKUPS,
    views: [
        {
            id: "chart",
            labelKey: "views.chart",
            Component: TypingChartView,
            buildCsv: (props) => {
                const t = translator(props.language);
                const model = buildChartModel(
                    props.slice.rows,
                    props.state,
                    typingKind(props.organism.en)
                );
                const kind = typingKind(props.organism.en);
                return buildTypingZip({
                    figures: model ? figures(model.drawn, model.legend) : [],
                    headers: headersOf(t),
                    subtypeName: subtypeName(t, kind),
                    searchParameters: searchParameters(props, model?.year),
                });
            },
            buildPng: async (container, props) => {
                const t = translator(props.language);
                const model = buildChartModel(
                    props.slice.rows,
                    props.state,
                    typingKind(props.organism.en)
                );
                if (!model) throw new Error("No data to draw.");
                const now = new Date();
                const { legend } = chartSvgProps(
                    model,
                    props.organism.en,
                    t,
                    new Intl.NumberFormat(props.language)
                );
                return buildTypingPng(
                    container,
                    props.organism.en,
                    model.year,
                    legend,
                    {
                        title: `${props.organism.label} · ${model.year}`,
                        generatedOn: t("typing.generatedOn", {
                            date: now.toLocaleString(props.language, {
                                dateStyle: "medium",
                                timeStyle: "short",
                            }),
                        }),
                    },
                    now
                );
            },
        },
        {
            id: "table",
            labelKey: "views.table",
            Component: TypingTableView,
            buildCsv: (props) => {
                const t = translator(props.language);
                const kind = typingKind(props.organism.en);
                const model = buildTableModel(props.rows, kind);
                return buildTypingZip({
                    figures: figures(model.groups, model.legend),
                    headers: headersOf(t),
                    subtypeName: subtypeName(t, kind),
                    searchParameters: searchParameters(props),
                });
            },
        },
    ],
    loadOrganisms: loadTypingOrganisms,
    loadSlice: loadTypingSlice,
    peekSlice: peekTypingSlice,
    summaryKey: "summary.typing",
};

function headersOf(t: (key: string) => string): Record<CsvColumn, string> {
    return Object.fromEntries(
        CSV_COLUMNS.map((c) => [c, t(`typing.columns.${c}`)])
    ) as Record<CsvColumn, string>;
}
