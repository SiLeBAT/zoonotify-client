import { ROUTER_BASENAME } from "../../app/shared/infrastructure/basePath";
import {
    translateLegacyUrl,
    RouterLocation,
    TranslateOptions,
} from "../legacyUrl";

/** Where a Link Finder result opens: a router link inside the new frontend, or a page of the current one. */
export type LinkTarget =
    | { kind: "router"; to: RouterLocation; href: string }
    | { kind: "page"; href: string };

/**
 * The Link Finder produces current-frontend URLs. Every one goes through the legacy URL translator:
 * built targets become explorer views (same tab, router), the rest stay links to the current
 * frontend (same tab, full page load).
 */
export function resolveLinkTarget(
    url: string,
    options: Partial<TranslateOptions> = {}
): LinkTarget {
    const result = translateLegacyUrl(url, {
        origin: window.location.origin,
        basePath: ROUTER_BASENAME,
        ...options,
    });
    if (result.kind === "new")
        return { kind: "router", to: result.to, href: result.href };
    return { kind: "page", href: result.href };
}
