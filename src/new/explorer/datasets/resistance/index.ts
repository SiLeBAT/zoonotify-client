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
