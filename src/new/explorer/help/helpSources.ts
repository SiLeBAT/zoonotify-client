import { Dataset, FilterKey, View } from "../urlState";

/**
 * Where each view's "?" text comes from (decision 163). A `tooltip` is a field of the CMS
 * `amr-page` single type and leads the panel; the `information` single type follows.
 * Views not listed (the Resistance table) have no text: the panel is only the Methodology link.
 */
export interface HelpSource {
    tooltip?: "trendTooltip" | "substanceTooltip" | "multiTooltip";
    information?: {
        endpoint:
            | "prevalence-information"
            | "trend-information"
            | "substance-information"
            | "multi-resistance-information"
            | "typing-information";
        /** `prevalence-information` has `content` only; the others a `title` and a `description`. */
        bodyField: "content" | "description";
    };
}

const PREVALENCE: HelpSource = {
    information: { endpoint: "prevalence-information", bodyField: "content" },
};
const TYPING: HelpSource = {
    information: { endpoint: "typing-information", bodyField: "description" },
};

const SOURCES: Record<string, HelpSource> = {
    "prevalence/chart": PREVALENCE,
    "prevalence/table": PREVALENCE,
    "resistance/trend": {
        tooltip: "trendTooltip",
        information: {
            endpoint: "trend-information",
            bodyField: "description",
        },
    },
    "resistance/substances": {
        tooltip: "substanceTooltip",
        information: {
            endpoint: "substance-information",
            bodyField: "description",
        },
    },
    "resistance/multi-resistance": {
        tooltip: "multiTooltip",
        information: {
            endpoint: "multi-resistance-information",
            bodyField: "description",
        },
    },
    "resistance/table": {},
    "typing/chart": TYPING,
    "typing/table": TYPING,
};

export const helpSourceFor = (dataset: Dataset, view: View): HelpSource =>
    SOURCES[`${dataset}/${view}`] ?? {};

/** Things that carry an "i": the rail filters, the organism, the years, the picker, the substances. */
export type InfoSubject =
    | FilterKey
    | "microorganism"
    | "years"
    | "combinations"
    | "substance";

/**
 * Filter -> the CMS `informations` title per language. The CMS match is on the title, compared
 * case-insensitively, so the new frontend's own labels can be worded freely. A filter with no
 * entry, or whose title the CMS does not have, gets no "i".
 */
export const INFO_TITLES: Record<InfoSubject, { de: string; en: string }> = {
    microorganism: { de: "Mikroorganismen", en: "Microorganism" },
    years: { de: "Erhebungsjahr", en: "Sampling year" },
    combinations: { de: "Kombinationen", en: "Combinations" },
    substance: {
        de: "Antimikrobielle Substanz",
        en: "Antimicrobial substance",
    },
    superCategorySampleOrigin: {
        de: "Oberkategorie Probenursprung",
        en: "Superordinate sample origin",
    },
    sampleOrigin: { de: "Probenursprung", en: "Sample origin" },
    samplingStage: { de: "Probenahmestelle", en: "Sampling stage" },
    matrixGroup: { de: "Matrixgruppe", en: "Matrix group" },
    matrix: { de: "Matrix", en: "Matrix" },
    species: { de: "Spezies", en: "Species" },
};

export interface InformationEntry {
    title?: string | null;
    content?: string | null;
}

/** The text of the `informations` entry for a subject, or undefined (no entry, empty text). */
export function findInformation(
    entries: readonly InformationEntry[],
    subject: InfoSubject,
    language: "de" | "en"
): string | undefined {
    const wanted = INFO_TITLES[subject][language].toLowerCase();
    const entry = entries.find((e) => e.title?.trim().toLowerCase() === wanted);
    const content = entry?.content?.trim();
    return content ? content : undefined;
}
