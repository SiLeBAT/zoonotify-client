import { ComponentType } from "react";
import { Antimicrobial } from "./pages/contentPages/Antimicrobial";
import { MicrobialCounts } from "./pages/contentPages/MicrobialCounts";

/**
 * A page the new frontend has built.
 *
 * `path` is relative to the app's base (no leading slash; "" is home).
 * `labelKey` is a key of the `new/Layout` namespace, shown in the menu.
 */
export interface BuiltPage {
    path: string;
    labelKey: string;
    Component: ComponentType;
    /** Set false for a routable page the menu should not list. */
    inMenu?: boolean;
    /**
     * Key of this page's title and description in the `new/Seo` namespace.
     * Default: the path with "/" turned into "-" ("" is "home").
     */
    seoKey?: string;
}

/**
 * THE list of built pages. The router and the menu both read it, so a page
 * exists in the new frontend exactly when it is here. Each page ticket appends
 * one entry (and its `menu.*` label in both Layout.json files). Until then
 * every URL shows the "being built" placeholder.
 */
export const BUILT_PAGES: readonly BuiltPage[] = [
    // Content pages, after the datasets in the menu. Paths are the legacy
    // translator's LEGACY_ROUTES `newPath` values.
    {
        path: "microbial-counts",
        labelKey: "menu.microbialCounts",
        Component: MicrobialCounts,
    },
    {
        path: "antimicrobial",
        labelKey: "menu.antimicrobial",
        Component: Antimicrobial,
    },
];

/** Pages the menu lists, in list order. */
export function menuPages(pages: readonly BuiltPage[]): BuiltPage[] {
    return pages.filter((page) => page.inMenu !== false);
}
