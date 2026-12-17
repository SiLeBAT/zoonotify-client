/** One `explanations` row of the CMS (Strapi v5, flat). `slug` and `uid` are optional extras. */
export interface ExplanationEntry {
    id?: number;
    title: string;
    description: string;
    section: string;
    slug?: string | null;
    uid?: string | null;
}

export type SectionCode = "MAIN" | "BACKGROUND" | "METHODS" | "GRAPHS" | "DATA";

/** Section order on the page and in the index. */
export const SECTION_ORDER: readonly SectionCode[] = [
    "MAIN",
    "BACKGROUND",
    "METHODS",
    "GRAPHS",
    "DATA",
];

const CODE_OF_CMS_SECTION: Record<string, SectionCode> = {
    MAIN: "MAIN",
    HINTERGRUND: "BACKGROUND",
    METHODEN: "METHODS",
    GRAPHIKEN: "GRAPHS",
    DATEN: "DATA",
};

export interface MethodologyEntry {
    anchor: string;
    title: string;
    description: string;
}

export interface MethodologySection {
    code: SectionCode;
    entries: MethodologyEntry[];
}

export const slugify = (text: string): string =>
    (text || "")
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

/**
 * Anchor of an entry, today's rule: slug, then uid, then `sec-<id>`, then the
 * slugified title. (`id` differs per language, so `sec-<id>` links only work
 * in the language they were made in.)
 */
export const anchorOf = (entry: ExplanationEntry): string =>
    entry.slug ||
    entry.uid ||
    (entry.id != null ? `sec-${entry.id}` : slugify(entry.title));

/** CMS rows grouped by section in page order; an unknown section counts as MAIN. */
export function buildSections(
    entries: readonly ExplanationEntry[]
): MethodologySection[] {
    const sections = SECTION_ORDER.map(
        (code): MethodologySection => ({ code, entries: [] })
    );
    for (const entry of entries) {
        const title = entry.title?.trim() ?? "";
        const description = entry.description?.trim() ?? "";
        if (title === "" || description === "") continue;
        const code = CODE_OF_CMS_SECTION[entry.section] ?? "MAIN";
        sections
            .find((section) => section.code === code)
            ?.entries.push({ anchor: anchorOf(entry), title, description });
    }
    return sections.filter((section) => section.entries.length > 0);
}
