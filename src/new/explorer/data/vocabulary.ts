import { LookupEndpoints } from "../model";
import { Vocabulary, VocabularyEntry, VocabularyKey } from "../urlState";
import { CmsList, cmsGet, fieldParams } from "./cms";

interface NamedItem {
    documentId: string;
    name: string;
}

/** Names of one lookup collection in one language, in one small request. */
async function fetchNames(
    endpoint: string,
    language: "de" | "en"
): Promise<NamedItem[]> {
    const answer = await cmsGet<CmsList<NamedItem>>(endpoint, [
        ["locale", language],
        ...fieldParams(["name"]),
        ["pagination[pageSize]", "900"],
    ]);
    return answer.data;
}

/** Pairs the two languages' rows by documentId (equal across locales within one import). */
export function pairByDocumentId(
    en: NamedItem[],
    de: NamedItem[]
): VocabularyEntry[] {
    const german = new Map(de.map((item) => [item.documentId, item.name]));
    return en.map((item) => ({
        documentId: item.documentId,
        en: item.name,
        de: german.get(item.documentId) ?? item.name,
    }));
}

const cache = new Map<string, Promise<Vocabulary>>();

/**
 * The names of the lookups a dataset filters on, both languages, paired. Loaded once per page
 * visit and shared by every dataset (the key is the endpoint set). A failure is not cached.
 */
export function loadVocabulary(lookups: LookupEndpoints): Promise<Vocabulary> {
    const key = JSON.stringify(lookups);
    const hit = cache.get(key);
    if (hit) return hit;
    const pending = (async () => {
        const entries = Object.entries(lookups) as [VocabularyKey, string][];
        const lists = await Promise.all(
            entries.map(async ([vocabKey, endpoint]) => {
                const [en, de] = await Promise.all([
                    fetchNames(endpoint, "en"),
                    fetchNames(endpoint, "de"),
                ]);
                return [vocabKey, pairByDocumentId(en, de)] as const;
            })
        );
        return Object.fromEntries(lists) as Vocabulary;
    })();
    cache.set(key, pending);
    pending.catch(() => cache.delete(key));
    return pending;
}

/** Tests only. */
export const clearVocabularyCache = (): void => cache.clear();
