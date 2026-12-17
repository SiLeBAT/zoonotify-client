import { callApiService } from "../../../app/shared/infrastructure/api/callApi.service";
import {
    DATA_PROTECTION,
    EXTERNAL_LINKS,
} from "../../../app/shared/infrastructure/router/routes";

/** The CMS categories of an external link, in the order the page shows them. */
export const CATEGORY_ORDER = [
    "ONLINE_TOOLS",
    "REPORTS",
    "ORGANIZATION_AND_INSTITUTES",
    "LEGAL_REGULATION",
] as const;

export type LinkCategory = (typeof CATEGORY_ORDER)[number];

export interface ExternalLinkEntry {
    category?: string | null;
    content?: string | null;
}

export interface LinkGroup {
    category: LinkCategory;
    /** The Markdown list of the category (entries of one category joined). */
    content: string;
}

/**
 * Groups CMS entries by category in the fixed order. A category without text
 * is left out, and so is an entry whose category the page has no heading for.
 */
export function groupExternalLinks(
    entries: readonly ExternalLinkEntry[]
): LinkGroup[] {
    return CATEGORY_ORDER.flatMap((category) => {
        const content = entries
            .filter((entry) => entry.category === category)
            .map((entry) => entry.content?.trim() ?? "")
            .filter((text) => text !== "")
            .join("\n");
        return content === "" ? [] : [{ category, content }];
    });
}

/** The CMS's external links of one language; undefined when the call fails. */
export async function fetchExternalLinks(
    language: string
): Promise<ExternalLinkEntry[] | undefined> {
    try {
        const response = await callApiService<{ data?: unknown }>(
            `${EXTERNAL_LINKS}?locale=${language}&pagination[pageSize]=100`
        );
        const data = response.status === 200 ? response.data?.data : undefined;
        return Array.isArray(data) ? (data as ExternalLinkEntry[]) : undefined;
    } catch {
        return undefined;
    }
}

export interface DataProtectionText {
    subheading: string;
    content: string;
}

/** The declaration; undefined when the call fails or the text is empty. */
export async function fetchDataProtection(
    language: string
): Promise<DataProtectionText | undefined> {
    try {
        const response = await callApiService<{
            data?: { subheading?: string | null; content?: string | null };
        }>(`${DATA_PROTECTION}?locale=${language}`);
        const entry = response.status === 200 ? response.data?.data : undefined;
        const content = entry?.content?.trim() ?? "";
        if (!entry || content === "") return undefined;
        return { subheading: entry.subheading?.trim() ?? "", content };
    } catch {
        return undefined;
    }
}
