import { DatasetDefinition } from "../model";
import { prevalenceDataset } from "./prevalence";
import { typingDataset } from "./typing";
import { resistanceDataset } from "./resistance";

/**
 * THE list of datasets the explorer has built (rail dataset switch, router lookup). A dataset
 * ticket appends its definition here and one entry in `BUILT_PAGES` (src/new/pages.ts).
 */
// The list holds datasets with different row types; the shell only reads the shared part.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const BUILT_DATASETS: readonly DatasetDefinition<any>[] = [
    prevalenceDataset,
    resistanceDataset,
    typingDataset,
];
