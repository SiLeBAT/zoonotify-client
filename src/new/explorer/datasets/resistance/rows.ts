import { SliceRow } from "../../model";
import { FilterKey, Vocabulary } from "../../urlState";
import { toRef } from "../prevalence/rows";

/**
 * A resistance row: one substance's resistance rate in one combination of the food chain and
 * one year. The organism is the slice's (not repeated per row).
 */
export interface ResistanceRow extends SliceRow {
    id: string;
    /** Substance code as the CMS carries it (`CHL`, `ERY`; identical in both languages). */
    substance: string;
    /** Resistance rate in percent. */
    rate: number | null;
    /** Tested isolates (the N of the combination). */
    tested: number | null;
    resistant: number | null;
    ciMin: number | null;
    ciMax: number | null;
}

/** Relations of a resistance row that become rail dimensions (`species` is the CMS's `specie`). */
export const RESISTANCE_RELATIONS = [
    "superCategorySampleOrigin",
    "sampleOrigin",
    "samplingStage",
    "matrixGroup",
    "matrix",
] as const satisfies readonly FilterKey[];

interface Related {
    documentId: string;
    name: string;
}

/** `GET /resistances` row, only the fields the explorer asks for. */
export interface ResistanceApiItem {
    documentId: string;
    samplingYear: number;
    resistenzrate?: number | null;
    anzahlGetesteterIsolate?: number | null;
    anzahlResistenterIsolate?: number | null;
    minKonfidenzintervall?: number | null;
    maxKonfidenzintervall?: number | null;
    specie?: Related | null;
    antimicrobialSubstance?: Related | null;
    superCategorySampleOrigin?: Related | null;
    sampleOrigin?: Related | null;
    samplingStage?: Related | null;
    matrixGroup?: Related | null;
    matrix?: Related | null;
}

const num = (v: number | null | undefined): number | null =>
    typeof v === "number" && Number.isFinite(v) ? v : null;

/** An API row to a ResistanceRow, or null for a row without a usable year or substance. */
export function toResistanceRow(
    item: ResistanceApiItem,
    vocab: Vocabulary
): ResistanceRow | null {
    const substance = item.antimicrobialSubstance?.name;
    if (!substance || !Number.isInteger(item.samplingYear)) return null;
    const dims: ResistanceRow["dims"] = {};
    for (const key of RESISTANCE_RELATIONS)
        dims[key] = toRef(vocab, key, item[key]);
    dims.species = toRef(vocab, "species", item.specie);
    return {
        id: item.documentId,
        year: item.samplingYear,
        dims,
        substance,
        rate: num(item.resistenzrate),
        tested: num(item.anzahlGetesteterIsolate),
        resistant: num(item.anzahlResistenterIsolate),
        ciMin: num(item.minKonfidenzintervall),
        ciMax: num(item.maxKonfidenzintervall),
    };
}
