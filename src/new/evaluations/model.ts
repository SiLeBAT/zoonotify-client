import { FilterKey } from "./tokens";

/** One published evaluation, complete (title, description, category, diagram and data file). */
export interface Evaluation extends Record<FilterKey, string> {
    id: string;
    title: string;
    description: string;
    /** Absolute URL of the diagram image. */
    chartPath: string;
    /** Absolute URL of the CSV file. */
    dataPath: string;
}

/** What is selected per filter. Empty = nothing selected = no results. */
export type Selection = Record<FilterKey, string[]>;
