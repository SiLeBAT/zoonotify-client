import { CmsList, cmsGet } from "./cms";

/** The CMS holds more rows than the one page we asked for: showing it would silently cut data. */
export class TruncatedError extends Error {
    constructor(
        public readonly path: string,
        public readonly total: number,
        public readonly received: number
    ) {
        super(
            `${path}: the CMS holds ${total} rows but one page carried ${received}`
        );
        this.name = "TruncatedError";
    }
}

/**
 * THE way a loader fetches a collection: one request, and a loud failure (shown as "Erneut
 * versuchen") instead of a silently short result when `meta.pagination.total` says the page was
 * cut. Use it in every dataset loader; `cmsGet` alone has no such guard.
 */
export async function cmsGetList<T>(
    path: string,
    params: ReadonlyArray<readonly [string, string]> = []
): Promise<T[]> {
    const answer = await cmsGet<CmsList<T>>(path, params);
    const total = answer.meta?.pagination?.total;
    if (total !== undefined && total > answer.data.length)
        throw new TruncatedError(path, total, answer.data.length);
    return answer.data;
}
