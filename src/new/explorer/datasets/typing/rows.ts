import { SliceRow } from "../../model";
import { FilterKey, Vocabulary } from "../../urlState";
import { toRef } from "../prevalence/rows";

/**
 * A typing row: the isolates of one subtype in one combination and sampling year. `isolates` is
 * the N of the whole combination, `inSubtype` the share of them that carry this subtype.
 */
export interface TypingRow extends SliceRow {
    id: string;
    /** The subtype's name in the slice's language ("S. Enteritidis", "CC398 t011"). */
    subtype: string;
    isolates: number;
    inSubtype: number;
}

/** Relations of a typing row that become rail dimensions. */
export const TYPING_RELATIONS = [
    "superCategorySampleOrigin",
    "sampleOrigin",
    "samplingStage",
    "matrixGroup",
    "matrix",
] as const satisfies readonly FilterKey[];

type Related = { documentId: string; name: string } | null | undefined;

/** `GET /typing-results` row, only the fields the explorer asks for. */
export interface TypingApiItem {
    documentId: string;
    samplingYear: number;
    numberOfIsolates?: number | null;
    numberOfIsolatesInSubgroup?: number | null;
    microorganism?: Related;
    typingSubgroup?: Related;
    superCategorySampleOrigin?: Related;
    sampleOrigin?: Related;
    samplingStage?: Related;
    matrixGroup?: Related;
    matrix?: Related;
}

const count = (v: number | null | undefined): number | null =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;

/** An API row to a TypingRow, or null when it has no year, subtype or counts to draw. */
export function toTypingRow(
    item: TypingApiItem,
    vocab: Vocabulary
): TypingRow | null {
    const isolates = count(item.numberOfIsolates);
    const inSubtype = count(item.numberOfIsolatesInSubgroup);
    const subtype = item.typingSubgroup?.name;
    if (
        !Number.isInteger(item.samplingYear) ||
        isolates === null ||
        inSubtype === null ||
        !subtype
    )
        return null;
    const dims: TypingRow["dims"] = {};
    for (const key of TYPING_RELATIONS)
        dims[key] = toRef(vocab, key, item[key]);
    return {
        id: item.documentId,
        year: item.samplingYear,
        dims,
        subtype,
        isolates,
        inSubtype,
    };
}
