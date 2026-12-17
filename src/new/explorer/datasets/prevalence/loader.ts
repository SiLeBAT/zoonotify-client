import { fieldParams } from "../../data/cms";
import { cmsGetList } from "../../data/list";
import { LoadCache } from "../../data/sliceCache";
import { loadVocabulary } from "../../data/vocabulary";
import { LookupEndpoints, OrganismOption, Slice } from "../../model";
import { Language } from "../../urlState";
import {
    PREVALENCE_RELATIONS,
    PrevalenceApiItem,
    PrevalenceRow,
    toPrevalenceRow,
} from "./rows";

/** Collections that hold the names of the rail's filters (and the organisms). */
export const PREVALENCE_LOOKUPS: LookupEndpoints = {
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
    "numberOfSamples",
    "numberOfPositive",
    "percentageOfPositive",
    "ciMin",
    "ciMax",
] as const;

/** Server maximum (`rest.maxLimit`). One organism is well below it; this keeps "one request" true. */
const PAGE_SIZE = "8000";

const organismCache = new LoadCache<OrganismOption[]>();
const sliceCache = new LoadCache<Slice<PrevalenceRow>>();

/**
 * The organisms that have prevalence data, most rows first. Asks for the organism relation of
 * every row and nothing else (about 100 KB), because the chips come from the data (a lookup
 * would also list organisms without prevalence rows).
 */
export function loadPrevalenceOrganisms(
    language: Language
): Promise<OrganismOption[]> {
    return organismCache.get(language, async () => {
        const [vocab, items] = await Promise.all([
            loadVocabulary(PREVALENCE_LOOKUPS),
            cmsGetList<Pick<PrevalenceApiItem, "microorganism">>(
                "prevalences",
                [
                    ["locale", language],
                    ...fieldParams(["samplingYear"]),
                    POPULATE_NAME("microorganism"),
                    ["pagination[pageSize]", PAGE_SIZE],
                ]
            ),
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

/** One organism's prevalence rows in one language: one request, only the fields the table uses. */
export function loadPrevalenceSlice(
    organism: OrganismOption,
    language: Language
): Promise<Slice<PrevalenceRow>> {
    return sliceCache.get(`${organism.documentId}|${language}`, async () => {
        const [vocab, items] = await Promise.all([
            loadVocabulary(PREVALENCE_LOOKUPS),
            cmsGetList<PrevalenceApiItem>("prevalences", [
                ["locale", language],
                [
                    "filters[microorganism][documentId][$eq]",
                    organism.documentId,
                ],
                ...fieldParams(ROW_FIELDS),
                POPULATE_NAME("microorganism"),
                ...PREVALENCE_RELATIONS.map(POPULATE_NAME),
                ["pagination[pageSize]", PAGE_SIZE],
            ]),
        ]);
        const rows = items.flatMap((item) => {
            const row = toPrevalenceRow(item, vocab);
            return row ? [row] : [];
        });
        return { organism: organism.en, language, rows };
    });
}

/** The slice if it is already in memory (the shell then skips its loading state). */
export function peekPrevalenceSlice(
    organism: OrganismOption,
    language: Language
): Slice<PrevalenceRow> | undefined {
    return sliceCache.peek(`${organism.documentId}|${language}`);
}

/** Tests only. */
export function clearPrevalenceCaches(): void {
    organismCache.clear();
    sliceCache.clear();
}
