import { serializeCombination } from "./combination";
import {
    Combination,
    COMBINATION_DIMENSIONS,
    ExplorerUrlState,
    FILTER_KEYS,
    Language,
    VocabularyKey,
} from "./model";

/** One vocabulary entry in both languages (paired by documentId by the caller). */
export interface VocabularyEntry {
    documentId: string;
    en: string;
    de: string;
}

/**
 * Vocabulary lists as input. A key without a list is not checked (every value is kept).
 * `substance` holds the substance codes.
 */
export type Vocabulary = Partial<Record<VocabularyKey, VocabularyEntry[]>> & {
    substance?: string[];
};

export interface Unresolved {
    key: VocabularyKey | "combination" | "hideCombination" | "substance";
    value: string;
}

const norm = (s: string): string => s.trim().toLocaleLowerCase();

const entryFor = (
    vocab: Vocabulary,
    key: VocabularyKey,
    name: string,
    languages: Language[]
): VocabularyEntry | undefined => {
    const list = vocab[key];
    if (!list) return undefined;
    for (const l of languages) {
        const hit =
            list.find((e) => e[l] === name) ??
            list.find((e) => norm(e[l]) === norm(name));
        if (hit) return hit;
    }
    return undefined;
};

/** English name for a name written in either language (case-insensitive), or undefined. */
export const englishName = (
    vocab: Vocabulary,
    key: VocabularyKey,
    name: string
): string | undefined => entryFor(vocab, key, name, ["en", "de"])?.en;

/** The name to show for an English name in `lang`, or undefined if it is not in the list. */
export const displayName = (
    vocab: Vocabulary,
    key: VocabularyKey,
    english: string,
    lang: Language
): string | undefined => entryFor(vocab, key, english, ["en"])?.[lang];

/** A combination with every name shown in `lang` (names not in the lists are kept as they are). */
export const displayCombination = (
    c: Combination,
    vocab: Vocabulary,
    lang: Language
): Combination => {
    const out: Record<string, string> = {};
    for (const d of COMBINATION_DIMENSIONS) {
        const v = c[d];
        if (v === undefined) continue;
        out[d] = v === "" ? "" : displayName(vocab, d, v, lang) ?? v;
    }
    return out as unknown as Combination;
};

const resolveCombination = (
    c: Combination,
    vocab: Vocabulary
): Combination | undefined => {
    const out: Record<string, string> = {};
    for (const d of COMBINATION_DIMENSIONS) {
        const v = c[d];
        if (v === undefined) continue;
        if (v === "" || !vocab[d]) {
            out[d] = v;
            continue;
        }
        const name = englishName(vocab, d, v);
        if (name === undefined) return undefined;
        out[d] = name;
    }
    return out as unknown as Combination;
};

/**
 * Check every named value against the lists. Resolvable values are rewritten to the canonical
 * English name; the rest are removed from the state and returned for the explorer's notice.
 */
export const resolveAgainstVocabulary = (
    state: ExplorerUrlState,
    vocab: Vocabulary
): { state: ExplorerUrlState; unresolved: Unresolved[] } => {
    const unresolved: Unresolved[] = [];
    const next: ExplorerUrlState = { ...state, filters: { ...state.filters } };

    const one = (key: VocabularyKey, value: string): string | undefined => {
        if (!vocab[key]) return value;
        const name = englishName(vocab, key, value);
        if (name === undefined) unresolved.push({ key, value });
        return name;
    };

    if (state.organism !== undefined) {
        const name = one("microorganism", state.organism);
        if (name === undefined) delete next.organism;
        else next.organism = name;
    }
    for (const key of FILTER_KEYS) {
        next.filters[key] = Array.from(
            new Set(
                state.filters[key]
                    .map((v) => one(key, v))
                    .filter((v): v is string => v !== undefined)
            )
        );
    }
    const picks = (
        key: "combination" | "hideCombination",
        list: Combination[]
    ): Combination[] =>
        list.flatMap((c) => {
            const r = resolveCombination(c, vocab);
            if (!r) unresolved.push({ key, value: serializeCombination(c) });
            return r ? [r] : [];
        });
    const dedupeCombos = (l: Combination[]): Combination[] => {
        const seen = new Set<string>();
        return l.filter((c) => {
            const k = serializeCombination(c);
            return seen.has(k) ? false : (seen.add(k), true);
        });
    };
    next.combinations = dedupeCombos(picks("combination", state.combinations));
    next.hiddenCombinations = dedupeCombos(
        picks("hideCombination", state.hiddenCombinations)
    );

    const substances = state.substances.flatMap((s) => {
        if (!vocab.substance) return [s];
        const code = vocab.substance.find(
            (c) => c.toUpperCase() === s.trim().toUpperCase()
        );
        if (!code) unresolved.push({ key: "substance", value: s });
        return code ? [code] : [];
    });
    next.substances = Array.from(new Set(substances));
    return { state: next, unresolved };
};
