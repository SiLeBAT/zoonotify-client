import { fieldParams } from "../../../data/cms";
import { cmsGetList } from "../../../data/list";
import { LoadCache } from "../../../data/sliceCache";
import { loadVocabulary } from "../../../data/vocabulary";
import { OrganismOption, Slice } from "../../../model";
import { Language } from "../../../urlState";
import { RESISTANCE_LOOKUPS } from "../loader";
import { RESISTANCE_RELATIONS } from "../rows";
import { MultiApiItem, MultiRow, toMultiRow } from "./rows";

export const MULTI_FIELDS = [
    "samplingYear",
    "resistanceGroup",
    "anzahlIsolate",
    "anzahlGetesteterIsolate",
] as const;

/** Server maximum (`rest.maxLimit`); Salmonella is 576 rows. */
const PAGE_SIZE = "8000";

const cache = new LoadCache<Slice<MultiRow>>();

/** The request for one organism's multi-resistance rows in one language. */
export const multiParams = (
    documentId: string,
    language: Language
): [string, string][] => [
    ["locale", language],
    ["filters[microorganism][documentId][$eq]", documentId],
    ...fieldParams(MULTI_FIELDS),
    ["populate[specie][fields][0]", "name"],
    ...RESISTANCE_RELATIONS.map((relation): [string, string] => [
        `populate[${relation}][fields][0]`,
        "name",
    ]),
    ["pagination[pageSize]", PAGE_SIZE],
];

/** One organism's multi-resistance rows: one request, loaded when the view is first opened. */
export function loadMultiSlice(
    organism: OrganismOption,
    language: Language
): Promise<Slice<MultiRow>> {
    return cache.get(`${organism.documentId}|${language}`, async () => {
        const [vocab, items] = await Promise.all([
            loadVocabulary(RESISTANCE_LOOKUPS),
            cmsGetList<MultiApiItem>(
                "multi-resistances",
                multiParams(organism.documentId, language)
            ),
        ]);
        const rows = items.flatMap((item) => {
            const row = toMultiRow(item, vocab);
            return row ? [row] : [];
        });
        return { organism: organism.en, language, rows };
    });
}

/** The slice if it is already in memory. */
export function peekMultiSlice(
    organism: OrganismOption,
    language: Language
): Slice<MultiRow> | undefined {
    return cache.peek(`${organism.documentId}|${language}`);
}

/** Tests only. */
export function clearMultiCache(): void {
    cache.clear();
}
