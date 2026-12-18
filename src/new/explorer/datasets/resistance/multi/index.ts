import i18n from "i18next";
import { ViewDefinition } from "../../../model";
import { ResistanceRow } from "../rows";
import { viewOf } from "./bars";
import { buildMultiZip, MultiColumn } from "./csv";
import { loadMultiSlice } from "./loader";
import { MultiResistanceView } from "./MultiResistanceView";
import { buildMultiPng } from "./png";

const COLUMNS: readonly MultiColumn[] = [
    "combination",
    "group",
    "isolates",
    "tested",
    "proportion",
];

/** The Multi-resistance view of the Resistance dataset. */
export const multiResistanceView: ViewDefinition<ResistanceRow> = {
    id: "multi-resistance",
    labelKey: "views.multi-resistance",
    Component: MultiResistanceView,
    buildCsv: async ({ state, language, organism }) => {
        const lng = { lng: language };
        const slice = await loadMultiSlice(organism, language);
        const { drawn } = viewOf(slice.rows, state);
        const headers = Object.fromEntries(
            COLUMNS.map((c) => [c, i18n.t(`new/Explorer:multi.csv.${c}`, lng)])
        ) as Record<MultiColumn, string>;
        return buildMultiZip({
            bars: drawn,
            headers,
            groupLabel: (code) =>
                i18n.t(`new/Explorer:multi.groups.${code}`, lng),
            readme: i18n.t("new/Explorer:multi.readme", lng),
            searchParameters: {
                dataset: state.dataset,
                view: state.view,
                organism: state.organism,
                filters: state.filters,
                year: viewOf(slice.rows, state).year ?? null,
                combinations: state.combinations,
                hiddenCombinations: state.hiddenCombinations,
                language,
                link: window.location.href,
            },
        });
    },
    buildPng: async (container, { state, language, organism }) => {
        const lng = { lng: language };
        const slice = await loadMultiSlice(organism, language);
        const { year, scheme } = viewOf(slice.rows, state);
        if (year === undefined) throw new Error("No chart to download.");
        return buildMultiPng(container, organism.en, year, {
            title: i18n.t("new/Explorer:multi.pngTitle", {
                ...lng,
                organism: organism.label,
                year,
            }),
            generatedOn: i18n.t("new/Explorer:prevalence.chart.generatedOn", {
                ...lng,
                date: new Date().toLocaleString(language, {
                    dateStyle: "medium",
                    timeStyle: "short",
                }),
            }),
            legend: scheme.map((code) => ({
                code,
                label: i18n.t(`new/Explorer:multi.groups.${code}`, lng),
            })),
        });
    },
};
