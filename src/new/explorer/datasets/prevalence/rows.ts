import { Ref, SliceRow } from "../../model";
import { FilterKey, Vocabulary, VocabularyKey } from "../../urlState";

/** A prevalence row: the shared year and dimensions, plus the counts the table shows. */
export interface PrevalenceRow extends SliceRow {
    id: string;
    organism: Ref;
    samples: number | null;
    positives: number | null;
    percentPositive: number | null;
    ciMin: number | null;
    ciMax: number | null;
}

/** Relations of a prevalence row that become rail dimensions. */
export const PREVALENCE_RELATIONS = [
    "superCategorySampleOrigin",
    "sampleOrigin",
    "samplingStage",
    "matrixGroup",
    "matrix",
] as const satisfies readonly FilterKey[];

/** `GET /prevalences` row, only the fields the explorer asks for. */
export interface PrevalenceApiItem {
    documentId: string;
    samplingYear: number;
    numberOfSamples?: number | null;
    numberOfPositive?: number | null;
    percentageOfPositive?: number | null;
    ciMin?: number | null;
    ciMax?: number | null;
    microorganism?: { documentId: string; name: string } | null;
    superCategorySampleOrigin?: { documentId: string; name: string } | null;
    sampleOrigin?: { documentId: string; name: string } | null;
    samplingStage?: { documentId: string; name: string } | null;
    matrixGroup?: { documentId: string; name: string } | null;
    matrix?: { documentId: string; name: string } | null;
}

const num = (v: number | null | undefined): number | null =>
    typeof v === "number" && Number.isFinite(v) ? v : null;

/** The ref for a relation: the English name from the vocabulary, the label in the slice's language. */
export function toRef(
    vocab: Vocabulary,
    key: VocabularyKey,
    related: { documentId: string; name: string } | null | undefined
): Ref | null {
    if (!related) return null;
    const entry = vocab[key]?.find((e) => e.documentId === related.documentId);
    return {
        en: entry?.en ?? related.name,
        label: related.name,
    };
}

/** An API row to a PrevalenceRow, or null for a row without a usable year or organism. */
export function toPrevalenceRow(
    item: PrevalenceApiItem,
    vocab: Vocabulary
): PrevalenceRow | null {
    const organism = toRef(vocab, "microorganism", item.microorganism);
    if (!organism || !Number.isInteger(item.samplingYear)) return null;
    const dims: PrevalenceRow["dims"] = {};
    for (const key of PREVALENCE_RELATIONS)
        dims[key] = toRef(vocab, key, item[key]);
    return {
        id: item.documentId,
        year: item.samplingYear,
        organism,
        dims,
        samples: num(item.numberOfSamples),
        positives: num(item.numberOfPositive),
        percentPositive: num(item.percentageOfPositive),
        ciMin: num(item.ciMin),
        ciMax: num(item.ciMax),
    };
}
