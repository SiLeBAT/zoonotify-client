// Explorer URL state (ADR 0014). Pure types and tables; no React, no CMS.

export type Dataset = "prevalence" | "resistance" | "typing";
export type Language = "de" | "en";

export const VIEWS = {
    prevalence: ["chart", "table"],
    resistance: ["trend", "substances", "multi-resistance", "table"],
    typing: ["chart", "table"],
} as const;

export type ViewOf<D extends Dataset> = (typeof VIEWS)[D][number];
export type View = ViewOf<Dataset>;

export const DATASETS = Object.keys(VIEWS) as Dataset[];

/** Rail filters, in the order they are written. The organism (`microorganism`) is separate. */
export const FILTER_KEYS = [
    "superCategorySampleOrigin",
    "sampleOrigin",
    "samplingStage",
    "matrixGroup",
    "matrix",
    "species",
] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];
export type Filters = Record<FilterKey, string[]>;

/** Vocabulary lists a name can belong to: the organism and the rail filters. */
export type VocabularyKey = "microorganism" | FilterKey;

/**
 * One combination (a row of the food chain). English names; "" is an empty dimension.
 * `species` is present (possibly "") only for views that show it.
 */
export interface Combination {
    species?: string;
    superCategorySampleOrigin: string;
    sampleOrigin: string;
    samplingStage: string;
    matrixGroup: string;
    matrix: string;
}

/** Combination dimensions in the order they are joined with `~`. */
export const COMBINATION_DIMENSIONS = [
    "species",
    "superCategorySampleOrigin",
    "sampleOrigin",
    "samplingStage",
    "matrixGroup",
    "matrix",
] as const;
export type CombinationDimension = (typeof COMBINATION_DIMENSIONS)[number];

export interface ExplorerUrlState {
    dataset: Dataset;
    view: View;
    /** English name of the organism; undefined = none chosen. */
    organism?: string;
    filters: Filters;
    yearFrom?: number;
    yearTo?: number;
    /** `combination` picks (shown). */
    combinations: Combination[];
    /** `hideCombination` picks. */
    hiddenCombinations: Combination[];
    /** `substance` picks, as codes. */
    substances: string[];
    /** `year` pick. */
    year?: number;
    lang?: Language;
}

/** Which picks a view uses. A view reads only these; the state may still carry the others. */
export const VIEW_PICKS: Record<
    string,
    readonly ("combination" | "hideCombination" | "substance" | "year")[]
> = {
    "prevalence/chart": ["combination"],
    "prevalence/table": [],
    "resistance/trend": ["combination", "substance"],
    "resistance/substances": ["combination", "year"],
    "resistance/multi-resistance": ["combination", "hideCombination", "year"],
    "resistance/table": [],
    "typing/chart": ["combination", "hideCombination", "year"],
    "typing/table": [],
};

/** Views that draw every combination by default (they store the shorter of shown / hidden). */
export const DRAW_EVERYTHING_VIEWS: readonly string[] = [
    "resistance/multi-resistance",
    "typing/chart",
];

export const defaultView = (dataset: Dataset): View => VIEWS[dataset][0];

export const isDataset = (v: string): v is Dataset =>
    Object.prototype.hasOwnProperty.call(VIEWS, v);
export const isViewOf = (dataset: Dataset, v: string): v is View =>
    (VIEWS[dataset] as readonly string[]).includes(v);

export const emptyFilters = (): Filters => ({
    superCategorySampleOrigin: [],
    sampleOrigin: [],
    samplingStage: [],
    matrixGroup: [],
    matrix: [],
    species: [],
});

export const emptyExplorerState = (
    dataset: Dataset,
    view: View = defaultView(dataset)
): ExplorerUrlState => ({
    dataset,
    view,
    filters: emptyFilters(),
    combinations: [],
    hiddenCombinations: [],
    substances: [],
});

/** Something in a URL that could not be used. The explorer decides what to tell the visitor. */
export type UrlProblem =
    | { kind: "not-explorer-path"; value: string }
    | { kind: "unknown-dataset"; value: string }
    | { kind: "unknown-view"; value: string; dataset: Dataset }
    | { kind: "invalid-value"; key: string; value: string }
    | { kind: "inverted-year-range"; yearFrom: number; yearTo: number }
    | { kind: "unreadable-z" }
    | { kind: "legacy-payload" };
