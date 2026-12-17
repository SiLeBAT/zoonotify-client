import { callApiService } from "../../../app/shared/infrastructure/api/callApi.service";
import { CMS_API_ENDPOINT } from "../../../app/shared/infrastructure/router/routes";

/** The CMS answered, but not with 200 (callApiService returns the status instead of throwing). */
export class CmsError extends Error {
    constructor(public readonly status: number, public readonly url: string) {
        super(`CMS answered ${status} for ${url}`);
        this.name = "CmsError";
    }
}

/** `a[b]=c` pairs joined with `&`; values are encoded, keys are not (Strapi brackets stay readable). */
export function query(
    params: ReadonlyArray<readonly [string, string]>
): string {
    return params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
}

/** `fields[0]=a&fields[1]=b` */
export const fieldParams = (
    fields: readonly string[],
    prefix = "fields"
): [string, string][] =>
    fields.map((f, i): [string, string] => [`${prefix}[${i}]`, f]);

/**
 * GET `<CMS>/api/<path>?<query>`. Throws CmsError on any status but 200 and lets network errors
 * through, so every loader fails the same two ways and the shell shows "Erneut versuchen".
 */
export async function cmsGet<T extends object>(
    path: string,
    params: ReadonlyArray<readonly [string, string]> = []
): Promise<T> {
    const url = `${CMS_API_ENDPOINT}/${path}${
        params.length > 0 ? `?${query(params)}` : ""
    }`;
    const response = await callApiService<T>(url, {
        method: "GET",
        headers: { Accept: "application/json" },
    });
    if (response.status !== 200 || !response.data)
        throw new CmsError(response.status, url);
    return response.data;
}

/** Strapi v5 list answer. */
export interface CmsList<T> {
    data: T[];
    meta?: { pagination?: { total?: number } };
}
