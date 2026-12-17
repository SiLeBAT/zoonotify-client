import { SliceRow } from "../../../model";
import { Vocabulary } from "../../../urlState";
import { toRef } from "../../prevalence/rows";
import { RESISTANCE_RELATIONS } from "../rows";

/**
 * One row of the multi-resistance collection: the number of isolates of one combination and year
 * that fall into one resistance group. These rows are not resistance rows (no substance, no
 * rate), so the view loads them itself instead of the shell's slice.
 */
export interface MultiRow extends SliceRow {
    id: string;
    /** Resistance group code (0 susceptible, 1-4 = n x, 5 = >4x, 6-9 = 5x-8x, 10 = >8x). */
    group: number;
    /** Isolates in this group. */
    isolates: number;
    /** Tested isolates of the whole combination (N). */
    tested: number;
}

interface Related {
    documentId: string;
    name: string;
}

/** `GET /multi-resistances` row, only the fields the explorer asks for. */
export interface MultiApiItem {
    documentId: string;
    samplingYear: number;
    resistanceGroup: number;
    anzahlIsolate: number;
    anzahlGetesteterIsolate: number;
    specie?: Related | null;
    superCategorySampleOrigin?: Related | null;
    sampleOrigin?: Related | null;
    samplingStage?: Related | null;
    matrixGroup?: Related | null;
    matrix?: Related | null;
}

const whole = (v: unknown): v is number =>
    typeof v === "number" && Number.isInteger(v);

/** An API row to a MultiRow, or null for a row without a usable year, group or counts. */
export function toMultiRow(
    item: MultiApiItem,
    vocab: Vocabulary
): MultiRow | null {
    if (
        !whole(item.samplingYear) ||
        !whole(item.resistanceGroup) ||
        !whole(item.anzahlIsolate) ||
        !whole(item.anzahlGetesteterIsolate)
    )
        return null;
    const dims: MultiRow["dims"] = {};
    for (const key of RESISTANCE_RELATIONS)
        dims[key] = toRef(vocab, key, item[key]);
    dims.species = toRef(vocab, "species", item.specie);
    return {
        id: item.documentId,
        year: item.samplingYear,
        dims,
        group: item.resistanceGroup,
        isolates: item.anzahlIsolate,
        tested: item.anzahlGetesteterIsolate,
    };
}
