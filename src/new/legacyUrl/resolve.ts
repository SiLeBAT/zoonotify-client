import { englishName, Vocabulary, VocabularyKey } from "../explorer/urlState";

/** Strapi v5 documentIds are 24 lowercase alphanumerics. Without a vocabulary this is how an id is told from a name. */
const DOCUMENT_ID = /^[a-z0-9]{24}$/;
export const looksLikeDocumentId = (v: string): boolean => DOCUMENT_ID.test(v);

export type DropReason =
    | "unresolved"
    | "needs-vocabulary"
    | "over-cap"
    | "invalid"
    | "unreadable";

export interface Dropped {
    key: string;
    value: string;
    reason: DropReason;
}

/** Something deliberately not carried over (no equivalent in the new frontend). Not worth a notice. */
export interface Ignored {
    key: string;
    value: string;
    reason:
        | "chart-organism"
        | "scattered-years"
        | "nothing-shown"
        | "substances-unused"
        | "extra-organism";
}

export type Resolution =
    | { ok: true; name: string }
    | { ok: false; reason: "unresolved" | "needs-vocabulary" };

/** English name for a value that is a name (either language) or an old documentId. */
export const resolveValue = (
    vocab: Vocabulary | undefined,
    key: VocabularyKey,
    value: string
): Resolution => {
    const list = vocab?.[key];
    if (!vocab || !list) {
        return looksLikeDocumentId(value)
            ? { ok: false, reason: "needs-vocabulary" }
            : { ok: true, name: value };
    }
    const byId = list.find((e) => e.documentId === value);
    if (byId) return { ok: true, name: byId.en };
    const name = englishName(vocab, key, value);
    return name === undefined
        ? { ok: false, reason: "unresolved" }
        : { ok: true, name };
};

/**
 * Split a comma-joined list. Names may contain commas ("Eggshells, eggs, unsorted"), so when a
 * list is known the longest run of pieces that is a known value wins.
 */
export const splitCommaList = (
    raw: string,
    isKnown: (value: string) => boolean
): string[] => {
    const parts = raw.split(",");
    const out: string[] = [];
    let i = 0;
    while (i < parts.length) {
        let take = 1;
        for (let j = parts.length; j > i + 1; j--) {
            if (isKnown(parts.slice(i, j).join(",").trim())) {
                take = j - i;
                break;
            }
        }
        const v = parts
            .slice(i, i + take)
            .join(",")
            .trim();
        if (v) out.push(v);
        i += take;
    }
    return out;
};

interface OrganismLabel {
    /** Name used when there is no vocabulary. */
    fallback: string;
    /** Finds the CMS name in a list, as the current pages do (`buildMicroorganismFilter`). */
    matches?: (name: string) => boolean;
}

/** The fixed organism labels of the current AMR and typing pages. */
const ORGANISM_LABELS: Record<string, OrganismLabel> = {
    "E. coli": { fallback: "E. coli" },
    "ESBL/AmpC E. coli": {
        fallback: "ESBL/AmpC E. coli",
        matches: (n) => n.includes("ESBL"),
    },
    "Campylobacter spp.": { fallback: "Campylobacter spp." },
    "Salmonella spp.": { fallback: "Salmonella spp." },
    "Listeria monocytogenes": { fallback: "Listeria monocytogenes" },
    MRSA: {
        fallback: "Methicillin-resistant Staphylococcus aureus (MRSA)",
        matches: (n) => n.includes("(MRSA)"),
    },
    STEC: {
        fallback: "Shigatoxin-producing E. coli (STEC)",
        matches: (n) => n.includes("(STEC)"),
    },
    "Enterococcus spp.": { fallback: "Enterococcus spp." },
};

export const isOrganismLabel = (v: string): boolean =>
    Object.prototype.hasOwnProperty.call(ORGANISM_LABELS, v);

/** The English CMS name for an AMR / typing page organism label (or, failing that, a name or id). */
export const resolveOrganismLabel = (
    vocab: Vocabulary | undefined,
    value: string
): Resolution => {
    if (!isOrganismLabel(value))
        return resolveValue(vocab, "microorganism", value);
    const label = ORGANISM_LABELS[value];
    const list = vocab?.microorganism;
    if (!list) return { ok: true, name: label.fallback };
    const exact = resolveValue(vocab, "microorganism", value);
    if (exact.ok) return exact;
    const hit =
        label.matches &&
        list.find((e) => label.matches?.(e.en) || label.matches?.(e.de));
    return hit
        ? { ok: true, name: hit.en }
        : { ok: false, reason: "unresolved" };
};
