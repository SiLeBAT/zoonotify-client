/**
 * The legacy route table: every route of the current frontend and where it leads in the new
 * one (ADR 0014). `newPath` is relative to the app's base, like `BuiltPage.path`.
 */
export type LegacyRouteKind = "explorer" | "page";

export interface LegacyRoute {
    /** Current-frontend path (`pageRoute` in the current router). Matched exactly, trailing slash ignored. */
    path: string;
    kind: LegacyRouteKind;
    /** New page path ("" is home). For an explorer route: `explore/<dataset>`. */
    newPath: string;
    /** `lang`: only `lang` (`locale` alias folded in) survives; `all`: the query is kept as it is. */
    query: "lang" | "all" | "translated";
}

export const EXPLORER_PATH = "explore";

export const LEGACY_ROUTES: readonly LegacyRoute[] = [
    { path: "/", kind: "page", newPath: "", query: "lang" },
    {
        path: "/prevalence",
        kind: "explorer",
        newPath: `${EXPLORER_PATH}/prevalence`,
        query: "translated",
    },
    {
        path: "/antibiotic-resistance",
        kind: "explorer",
        newPath: `${EXPLORER_PATH}/resistance`,
        query: "translated",
    },
    {
        path: "/microbial-typing",
        kind: "explorer",
        newPath: `${EXPLORER_PATH}/typing`,
        query: "translated",
    },
    {
        path: "/evaluations",
        kind: "page",
        newPath: "evaluations",
        query: "all",
    },
    {
        path: "/explanations",
        kind: "page",
        newPath: "methodology",
        query: "lang",
    },
    {
        path: "/microbial-counts",
        kind: "page",
        newPath: "microbial-counts",
        query: "lang",
    },
    {
        path: "/antimicrobial",
        kind: "page",
        newPath: "antimicrobial",
        query: "lang",
    },
    { path: "/links", kind: "page", newPath: "links", query: "lang" },
    {
        path: "/dataProtectionDeclaration",
        kind: "page",
        newPath: "data-protection",
        query: "lang",
    },
];

/** Hosts whose links count as ZooNotify's (besides a link with no host). */
export const ZOONOTIFY_HOSTS: readonly string[] = [
    "zoonotify.bfr.berlin",
    "zoonotify-dev.bfr.berlin",
];

export const findLegacyRoute = (pathname: string): LegacyRoute | undefined => {
    const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
    return LEGACY_ROUTES.find((r) => r.path === clean);
};

/**
 * A target is built when the shared list of built pages has an entry for its `newPath` (or below
 * it, e.g. `explore/prevalence/:view`). Each explorer dataset is its own entry:
 * `explore/prevalence`, `explore/resistance`, `explore/typing`.
 */
export const isBuilt = (
    pages: readonly { path: string }[],
    route: LegacyRoute
): boolean =>
    pages.some(
        (p) =>
            p.path === route.newPath || p.path.startsWith(`${route.newPath}/`)
    );
