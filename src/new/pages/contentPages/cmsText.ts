import { callApiService } from "../../../app/shared/infrastructure/api/callApi.service";
import {
    AMU_PAGE,
    MICROBIAL_COUNTS,
} from "../../../app/shared/infrastructure/router/routes";

/** A content page's text from the CMS. */
export interface PageText {
    title: string;
    description: string;
}

interface Entry {
    title?: string | null;
    description?: string | null;
}

/** An entry with something to show, else undefined (the page then shows its fallback text). */
export function toPageText(
    entry: Entry | null | undefined
): PageText | undefined {
    const description = entry?.description?.trim() ?? "";
    if (!entry || description === "") return undefined;
    return { title: entry.title?.trim() ?? "", description };
}

async function fetchJson(url: string): Promise<unknown> {
    try {
        const response = await callApiService<{ data?: unknown }>(url);
        // 404 (no published entry yet) and a null single type both mean "no text".
        return response.status === 200 ? response.data?.data : undefined;
    } catch {
        // An outage is announced by the shell's notice, not here.
        return undefined;
    }
}

/** Microbial counts: the newest entry of the `microbial-counts` collection (Strapi v5, flat). */
export async function fetchMicrobialCounts(
    language: string
): Promise<PageText | undefined> {
    const data = await fetchJson(
        `${MICROBIAL_COUNTS}?locale=${language}&sort=publishedAt:desc&pagination[pageSize]=1`
    );
    return toPageText(Array.isArray(data) ? (data[0] as Entry) : undefined);
}

/** Antimicrobial use: the `amu-page` single type. */
export async function fetchAmuPage(
    language: string
): Promise<PageText | undefined> {
    const data = await fetchJson(`${AMU_PAGE}?locale=${language}`);
    return toPageText(
        data && !Array.isArray(data) ? (data as Entry) : undefined
    );
}
