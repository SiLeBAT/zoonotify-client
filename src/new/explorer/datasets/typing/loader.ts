import { fieldParams } from "../../data/cms";
import { cmsGetList } from "../../data/list";
import { LoadCache } from "../../data/sliceCache";
import { loadVocabulary } from "../../data/vocabulary";
import { LookupEndpoints, OrganismOption, Slice } from "../../model";
import { Language } from "../../urlState";
import {
    TYPING_RELATIONS,
    TypingApiItem,
    TypingRow,
    toTypingRow,
} from "./rows";

/** Collections that hold the names of the rail's filters (and the organisms). */
export const TYPING_LOOKUPS: LookupEndpoints = {
    microorganism: "microorganisms",
    superCategorySampleOrigin: "super-category-sample-origins",
    sampleOrigin: "sample-origins",
    samplingStage: "sampling-stages",
    matrixGroup: "matrix-groups",
    matrix: "matrices",
};

const POPULATE_NAME = (relation: string): [string, string] => [
    `populate[${relation}][fields][0]`,
    "name",
];

const ROW_FIELDS = [
    "samplingYear",
    "numberOfIsolates",
    "numberOfIsolatesInSubgroup",
] as const;

const PAGE_SIZE = "8000";

/**
 * Organisms the CMS holds with more than one typing method: the chart shows exactly one of them
 * (MRSA: the clonal groups, not the spa types). The method's name per locale, as the CMS has it;
 * both are sent, so one request serves either language.
 */
const CHARTED_TYPING: ReadonlyArray<{
    nameContains: string;
    typings: readonly string[];
}> = [
    {
        nameContains: "(MRSA)",
        typings: ["MRSA Clonal Complex", "MRSA klonale Gruppe"],
    },
];

const typingFilter = (en: string): Array<[string, string]> => {
    const charted = CHARTED_TYPING.find((c) => en.includes(c.nameContains));
    return charted
        ? charted.typings.map((name, i): [string, string] => [
              `filters[typing][name][$in][${i}]`,
              name,
          ])
        : [];
};

const organismCache = new LoadCache<OrganismOption[]>();
const sliceCache = new LoadCache<Slice<TypingRow>>();

/** The organisms that have typing data, most rows first (the chips come from the data). */
export function loadTypingOrganisms(
    language: Language
): Promise<OrganismOption[]> {
    return organismCache.get(language, async () => {
        const [vocab, items] = await Promise.all([
            loadVocabulary(TYPING_LOOKUPS),
            cmsGetList<Pick<TypingApiItem, "microorganism">>("typing-results", [
                ["locale", language],
                ...fieldParams(["samplingYear"]),
                POPULATE_NAME("microorganism"),
                ["pagination[pageSize]", PAGE_SIZE],
            ]),
        ]);
        const counts = new Map<string, OrganismOption>();
        for (const { microorganism } of items) {
            if (!microorganism) continue;
            const hit = counts.get(microorganism.documentId);
            if (hit) {
                hit.count += 1;
                continue;
            }
            const entry = vocab.microorganism?.find(
                (e) => e.documentId === microorganism.documentId
            );
            counts.set(microorganism.documentId, {
                documentId: microorganism.documentId,
                en: entry?.en ?? microorganism.name,
                label: microorganism.name,
                count: 1,
            });
        }
        return Array.from(counts.values()).sort(
            (a, b) => b.count - a.count || a.en.localeCompare(b.en)
        );
    });
}

/** One organism's typing rows in one language: one request, only the fields the views use. */
export function loadTypingSlice(
    organism: OrganismOption,
    language: Language
): Promise<Slice<TypingRow>> {
    return sliceCache.get(`${organism.documentId}|${language}`, async () => {
        const [vocab, items] = await Promise.all([
            loadVocabulary(TYPING_LOOKUPS),
            cmsGetList<TypingApiItem>("typing-results", [
                ["locale", language],
                [
                    "filters[microorganism][documentId][$eq]",
                    organism.documentId,
                ],
                ...typingFilter(organism.en),
                ...fieldParams(ROW_FIELDS),
                POPULATE_NAME("typingSubgroup"),
                ...TYPING_RELATIONS.map(POPULATE_NAME),
                ["pagination[pageSize]", PAGE_SIZE],
            ]),
        ]);
        const rows = items.flatMap((item) => {
            const row = toTypingRow(item, vocab);
            return row ? [row] : [];
        });
        return { organism: organism.en, language, rows };
    });
}

/** The slice if it is already in memory (the shell then skips its loading state). */
export function peekTypingSlice(
    organism: OrganismOption,
    language: Language
): Slice<TypingRow> | undefined {
    return sliceCache.peek(`${organism.documentId}|${language}`);
}

/** Tests only. */
export function clearTypingCaches(): void {
    organismCache.clear();
    sliceCache.clear();
}
