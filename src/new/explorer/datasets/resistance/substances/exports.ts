import i18n from "i18next";
import { ExportFile, ViewProps } from "../../../model";
import { AMR_LOGO } from "../../../png";
import { buildChartPng } from "../../prevalence/chart/png";
import { buildResistanceZip, Column, COLUMNS } from "../csv";
import { ResistanceRow } from "../rows";
import {
    buildGroups,
    exportRows,
    hasSpecies,
    resolvePicks,
    resolveYear,
    yearsOf,
} from "./data";

/** What the view draws, worked out again from the shell's props (the export has no access to the view's state). */
function drawn(props: ViewProps<ResistanceRow>): {
    year: number;
    picks: ReturnType<typeof resolvePicks>;
    withSpecies: boolean;
} {
    const year = resolveYear(props.state.year, yearsOf(props.rows)) ?? 0;
    const withSpecies = hasSpecies(props.rows);
    const groups = buildGroups(props.rows, year, withSpecies);
    return {
        year,
        picks: resolvePicks(props.state.combinations, groups),
        withSpecies,
    };
}

/** The CSV ZIP: the rows behind the bars of the shown year. */
export function buildSubstancesCsv(
    props: ViewProps<ResistanceRow>
): Promise<ExportFile> {
    const { rows, state, language, organism } = props;
    const { year, picks, withSpecies } = drawn(props);
    const headers = Object.fromEntries(
        COLUMNS.map((c) => [
            c,
            i18n.t(`new/Explorer:resistance.columns.${c}`, { lng: language }),
        ])
    ) as Record<Column, string>;
    return buildResistanceZip({
        rows: exportRows(rows, year, picks, withSpecies),
        headers,
        organismLabel: organism.label,
        searchParameters: {
            dataset: state.dataset,
            view: state.view,
            organism: organism.en,
            filters: state.filters,
            yearFrom: state.yearFrom ?? null,
            yearTo: state.yearTo ?? null,
            year,
            combinations: picks.map((p) => p.key),
            language,
            link: window.location.href,
        },
    });
}

/** The PNG of the chart as drawn, with its legend. */
export function buildSubstancesPng(
    container: HTMLElement,
    props: ViewProps<ResistanceRow>
): Promise<ExportFile> {
    const { language, organism } = props;
    const { year, picks } = drawn(props);
    const now = new Date();
    return buildChartPng(
        container,
        organism.en,
        picks.map((p) => ({ label: `${p.label} (N=${p.n ?? "?"})` })),
        {
            title: `${organism.label} · ${year}`,
            solidMarks: true,
            logo: AMR_LOGO,
            generatedOn: i18n.t("new/Explorer:prevalence.chart.generatedOn", {
                lng: language,
                date: now.toLocaleString(language, {
                    dateStyle: "medium",
                    timeStyle: "short",
                }),
            }),
        },
        now,
        "resistance-substances"
    );
}
