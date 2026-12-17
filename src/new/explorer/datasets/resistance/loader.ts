import { fieldParams , cmsGet, CmsList } from "../../data/cms";
import { cmsGetList } from "../../data/list";
import { LoadCache } from "../../data/sliceCache";
import { loadVocabulary } from "../../data/vocabulary";
import { LookupEndpoints, OrganismOption, Slice } from "../../model";
import { Language } from "../../urlState";
import { PREVALENCE_LOOKUPS } from "../prevalence/loader";
import {
    RESISTANCE_RELATIONS,
    ResistanceApiItem,
    ResistanceRow,
    toResistanceRow,
} from "./rows";

/** Collections that hold the names of the rail's filters (and the organisms). */
export const RESISTANCE_LOOKUPS: LookupEndpoints = {
    ...PREVALENCE_LOOKUPS,
    species: "species",
};

const POPULATE_NAME = (relation: string): [string, string] => [
    `populate[${relation}][fields][0]`,
    "name",
];

export const ROW_FIELDS = [
    "samplingYear",
    "resistenzrate",
    "anzahlGetesteterIsolate",
    "anzahlResistenterIsolate",
    "minKonfidenzintervall",
    "maxKonfidenzintervall",
] as const;

/** Server maximum (`rest.maxLimit`). One organism is well below it (Salmonella: 2436 rows). */
const PAGE_SIZE = "8000";

const countCache = new LoadCache<Map<string, number>>();
const sliceCache = new LoadCache<Slice<ResistanceRow>>();

/** Request that counts one organism's rows: a page of one row and `meta.pagination.total`. */
export const countParams = (documentId: string): [string, string][] => [
    ["filters[microorganism][documentId][$eq]", documentId],
    ...fieldParams(["samplingYear"]),
    ["pagination[pageSize]", "1"],
];

/**
 * The organisms that have resistance rows, most rows first. All resistance rows together exceed
 * one page (9046 on QA) and weigh 2 MB per page, so the chips are counted per organism of the
 * lookup instead (one row requested each, only the total read). Counts do not depend on the
 * language, so they are loaded once.
 */
export async function loadResistanceOrganisms(
    language: Language
): Promise<OrganismOption[]> {
    const vocab = await loadVocabulary(RESISTANCE_LOOKUPS);
    const entries = vocab.microorganism ?? [];
    const counts = await countCache.get("counts", async () => {
        const totals = await Promise.all(
            entries.map(async (entry) => {
                const answer = await cmsGet<CmsList<unknown>>(
                    "resistances",
                    countParams(entry.documentId)
                );
                return [
                    entry.documentId,
                    answer.meta?.pagination?.total ?? answer.data.length,
                ] as const;
            })
        );
        return new Map(totals);
    });
    return entries
        .flatMap((entry) => {
            const count = counts.get(entry.documentId) ?? 0;
            return count > 0
                ? [
                      {
                          documentId: entry.documentId,
                          en: entry.en,
                          label: entry[language],
                          count,
                      },
                  ]
                : [];
        })
        .sort((a, b) => b.count - a.count || a.en.localeCompare(b.en));
}

/** One organism's resistance rows in one language: one request, only the fields the table uses. */
export function loadResistanceSlice(
    organism: OrganismOption,
    language: Language
): Promise<Slice<ResistanceRow>> {
    return sliceCache.get(`${organism.documentId}|${language}`, async () => {
        const [vocab, items] = await Promise.all([
            loadVocabulary(RESISTANCE_LOOKUPS),
            cmsGetList<ResistanceApiItem>("resistances", [
                ["locale", language],
                [
                    "filters[microorganism][documentId][$eq]",
                    organism.documentId,
                ],
                ...fieldParams(ROW_FIELDS),
                POPULATE_NAME("antimicrobialSubstance"),
                POPULATE_NAME("specie"),
                ...RESISTANCE_RELATIONS.map(POPULATE_NAME),
                ["pagination[pageSize]", PAGE_SIZE],
            ]),
        ]);
        const rows = items.flatMap((item) => {
            const row = toResistanceRow(item, vocab);
            return row ? [row] : [];
        });
        return { organism: organism.en, language, rows };
    });
}

/** The slice if it is already in memory (the shell then skips its loading state). */
export function peekResistanceSlice(
    organism: OrganismOption,
    language: Language
): Slice<ResistanceRow> | undefined {
    return sliceCache.peek(`${organism.documentId}|${language}`);
}

/** Tests only. */
export function clearResistanceCaches(): void {
    countCache.clear();
    sliceCache.clear();
}
