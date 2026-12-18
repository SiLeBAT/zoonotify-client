import { callApiService } from "../../../app/shared/infrastructure/api/callApi.service";
import { CMS_API_ENDPOINT } from "../../../app/shared/infrastructure/router/routes";
import { buildCutOffTable, CutOffTable, ResistanceTableEntry } from "./cutOffs";
import { ExplanationEntry } from "./sections";

/** Strapi's server limit is 8000; the CMS holds a dozen explanations. */
const PAGE_SIZE = 100;

/**
 * The `explanations` of the language. No entries (404, unpublished) is `[]`;
 * undefined means the CMS could not be reached.
 */
export async function fetchExplanations(
    language: string
): Promise<ExplanationEntry[] | undefined> {
    try {
        const response = await callApiService<{
            data?: ExplanationEntry[] | null;
        }>(
            `${CMS_API_ENDPOINT}/explanations?locale=${language}&pagination[pageSize]=${PAGE_SIZE}`
        );
        if (response.status === 404) return [];
        if (response.status !== 200) return undefined;
        return response.data?.data ?? [];
    } catch {
        // An outage is announced by the shell's notice.
        return undefined;
    }
}

/** The AMR cut-off tables of the language by `table_id` ("1", "3a", ...); undefined when the CMS fails. */
export async function fetchCutOffTables(
    language: string
): Promise<Record<string, CutOffTable> | undefined> {
    try {
        const response = await callApiService<{
            data?: ResistanceTableEntry[] | null;
        }>(
            `${CMS_API_ENDPOINT}/resistance-tables?locale=${language}` +
                "&populate[cut_offs][populate][antibiotic][fields][0]=name" +
                "&populate[cut_offs][populate][antibiotic][fields][1]=shortName" +
                `&pagination[pageSize]=${PAGE_SIZE}`
        );
        if (response.status !== 200) return undefined;
        const tables: Record<string, CutOffTable> = {};
        for (const entry of response.data?.data ?? []) {
            tables[entry.table_id] = buildCutOffTable(entry);
        }
        return tables;
    } catch {
        return undefined;
    }
}
