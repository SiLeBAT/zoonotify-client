import {
    BUILT_PAGES_FOR_LINKS,
    RouterLocation,
    translateLegacyUrl,
} from "./legacyBridge";

export interface LinkContext {
    /** The app's own origin, `window.location.origin`. */
    origin: string;
    /** The router basename ("/new" or ""). */
    basePath: string;
    /** Default: the new frontend's BUILT_PAGES. */
    builtPages?: readonly { path: string }[];
}

export type LinkTarget =
    /** A page of the new frontend: render a router link; `href` is the translated absolute URL. */
    | { kind: "internal"; href: string; to: RouterLocation }
    /** Same tab, plain anchor: in-page `#x`, `mailto:`, and ZooNotify pages the new frontend has not built. */
    | { kind: "plain"; href: string }
    /** Anything else: new tab, `noopener noreferrer`, an icon and an announced "opens in a new tab". */
    | { kind: "external"; href: string };

const SAME_TAB_SCHEME = /^(mailto|tel):/i;

/**
 * Decides what a link in CMS text becomes. Pure, no React: the legacy URL
 * translator does the rewriting (synchronously, without a vocabulary, so names
 * pass through as written and the explorer resolves them on load).
 */
export function classifyLink(
    rawHref: string | null | undefined,
    context: LinkContext
): LinkTarget {
    // An anchor without href (`<a name="x">`) arrives as null.
    const href = (rawHref ?? "").trim();
    if (href === "" || href.startsWith("#") || SAME_TAB_SCHEME.test(href)) {
        return { kind: "plain", href };
    }
    const result = translateLegacyUrl(href, {
        origin: context.origin,
        basePath: context.basePath,
        builtPages: context.builtPages ?? BUILT_PAGES_FOR_LINKS,
    });
    switch (result.kind) {
        case "new":
            return { kind: "internal", href: result.href, to: result.to };
        case "current":
            return { kind: "plain", href: result.href };
        default:
            return { kind: "external", href };
    }
}
