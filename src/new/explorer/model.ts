import { ComponentType } from "react";
import {
    CombinationDimension,
    Dataset,
    ExplorerUrlState,
    FilterKey,
    Language,
    View,
    VocabularyKey,
} from "./urlState";

/** A named value of a dimension: the English name (the key, ADR 0014) and the label in the slice's language. */
export interface Ref {
    en: string;
    label: string;
}

/** What every dataset's rows have in common: a year and the dimensions the rail filters on. */
export interface SliceRow {
    year: number;
    dims: Partial<Record<FilterKey, Ref | null>>;
}

/** One organism's rows in one language: the unit that is loaded and cached. */
export interface Slice<R extends SliceRow = SliceRow> {
    organism: string;
    language: Language;
    rows: R[];
}

/** An organism chip. `en` is the URL name, `label` the name in the active language. */
export interface OrganismOption {
    documentId: string;
    en: string;
    label: string;
    /** Rows in the dataset, used to order the chips. */
    count: number;
}

export interface FilterDimension {
    key: FilterKey;
    /** Key in the `new/Explorer` namespace under `filters.`. */
    labelKey: string;
}

/** Collection (below `/api/`) holding the names of a vocabulary key. */
export type LookupEndpoints = Partial<Record<VocabularyKey, string>>;

/** What the shell hands every view. */
// ViewProps and DatasetDefinition refer to each other (a view gets its dataset).
// eslint-disable-next-line @typescript-eslint/no-use-before-define
export interface ViewProps<R extends SliceRow = SliceRow> {
    // eslint-disable-next-line no-use-before-define, @typescript-eslint/no-use-before-define
    dataset: DatasetDefinition<R>;
    language: Language;
    organism: OrganismOption;
    /** The whole slice (for option lists and picks that ignore the rail). */
    slice: Slice<R>;
    /** Rows under every rail filter and the year range. */
    rows: R[];
    state: ExplorerUrlState;
    /** Change the URL state (the shell applies the history rule). */
    update: (change: (state: ExplorerUrlState) => ExplorerUrlState) => void;
}

export interface ExportFile {
    filename: string;
    blob: Blob;
}

export interface ViewDefinition<R extends SliceRow = SliceRow> {
    id: View;
    /** Key in `new/Explorer` under `views.`: the tab's name. */
    labelKey: string;
    Component: ComponentType<ViewProps<R>>;
    /** Present = the toolbar shows "CSV" and calls it with the same props as the view. */
    buildCsv?: (props: ViewProps<R>) => Promise<ExportFile>;
    /** Present = the toolbar shows "PNG" and calls it with the element wrapping the view. */
    buildPng?: (
        container: HTMLElement,
        props: ViewProps<R>
    ) => Promise<ExportFile>;
}

export interface DatasetDefinition<R extends SliceRow = SliceRow> {
    id: Dataset;
    /** Key in `new/Explorer` under `datasets.`. */
    labelKey: string;
    /** Rail filters in order; include `species` only where the data carries it. */
    dimensions: readonly FilterDimension[];
    lookups: LookupEndpoints;
    /**
     * Optional: the dimensions a combination pick names (default: all of them). A combination
     * of other dimensions (typing: sample origin, matrix, sampling stage) leaves the rest empty
     * in the URL, and those empty parts are not checked against the rows.
     */
    combinationDimensions?: readonly CombinationDimension[];
    views: readonly ViewDefinition<R>[];
    loadOrganisms: (language: Language) => Promise<OrganismOption[]>;
    loadSlice: (
        organism: OrganismOption,
        language: Language
    ) => Promise<Slice<R>>;
    /**
     * Optional: the slice if it is already in memory, synchronously (a `LoadCache.peek`). The
     * shell then skips the loading state, so a cached slice never remounts the view.
     */
    peekSlice?: (
        organism: OrganismOption,
        language: Language
    ) => Slice<R> | undefined;
    /** Key in `new/Explorer` under `summary.` ("n data points", with a `_plural` form and `{{n}}`). */
    summaryKey: string;
}
