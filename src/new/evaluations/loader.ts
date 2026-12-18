import { CMS_BASE_ENDPOINT } from "../../app/shared/infrastructure/router/routes";
import { CmsError, cmsGet, fieldParams } from "../explorer/data/cms";
import { cmsGetList } from "../explorer/data/list";
import { LoadCache } from "../explorer/data/sliceCache";
import { Evaluation } from "./model";
import { FILTER_KEYS } from "./tokens";

type Language = "de" | "en";

/** Server maximum (`rest.maxLimit`) is 8000; the collection holds about a hundred. */
const PAGE_SIZE = "900";
const FIELDS = ["title", "description", ...FILTER_KEYS];

/** The one request for every evaluation of a language (also what scripts/record-cms.js records). */
export const evaluationsParams = (language: Language): [string, string][] => [
    ["locale", language],
    ...fieldParams(FIELDS),
    ["populate[diagram][fields][0]", "url"],
    ["populate[csv_data][fields][0]", "url"],
    ["pagination[pageSize]", PAGE_SIZE],
];

interface ApiMedia {
    url?: string | null;
}
export interface EvaluationApiItem {
    documentId?: string;
    id?: number;
    title?: string | null;
    description?: string | null;
    diagram?: ApiMedia | null;
    csv_data?: ApiMedia | null;
    [key: string]: unknown;
}

/** Media urls are relative to the CMS host. */
const mediaUrl = (media: ApiMedia | null | undefined): string => {
    const url = media?.url?.trim() ?? "";
    if (url === "" || /^https?:\/\//.test(url)) return url;
    return `${CMS_BASE_ENDPOINT ?? ""}${url}`;
};

const text = (value: unknown): string =>
    typeof value === "string" ? value.trim() : "";

/**
 * Evaluations the page can show: title, description, a division of the list and both files must
 * be there (the current page drops incomplete entries the same way).
 */
export function toEvaluations(
    items: readonly EvaluationApiItem[]
): Evaluation[] {
    const rows: Evaluation[] = [];
    for (const item of items) {
        const row = {
            id: String(item.documentId ?? item.id ?? ""),
            title: text(item.title),
            description: text(item.description),
            chartPath: mediaUrl(item.diagram),
            dataPath: mediaUrl(item.csv_data),
            ...Object.fromEntries(
                FILTER_KEYS.map((key) => [key, text(item[key]).toUpperCase()])
            ),
        } as Evaluation;
        if (
            row.id !== "" &&
            row.title !== "" &&
            row.description !== "" &&
            row.category !== "" &&
            row.chartPath !== "" &&
            row.dataPath !== ""
        )
            rows.push(row);
    }
    return rows;
}

const cache = new LoadCache<Evaluation[]>();
const howToCache = new LoadCache<string | null>();

export const clearEvaluationCaches = (): void => {
    cache.clear();
    howToCache.clear();
};

export const loadEvaluations = (language: Language): Promise<Evaluation[]> =>
    cache.get(language, async () =>
        toEvaluations(
            await cmsGetList<EvaluationApiItem>(
                "evaluations",
                evaluationsParams(language)
            )
        )
    );

/** The "How to" text; null when the CMS has none (404 or an unpublished single type). */
export const loadHowTo = (language: Language): Promise<string | null> =>
    howToCache.get(language, async () => {
        try {
            const answer = await cmsGet<{ data?: { content?: string } | null }>(
                "evaluation-information",
                [["locale", language]]
            );
            const content = answer.data?.content?.trim();
            return content ? content : null;
        } catch (error) {
            if ((error as Partial<CmsError>).status === 404) return null;
            throw error;
        }
    });
