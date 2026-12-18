import { ComponentType } from "react";
import { ExplorerPage } from "./explorer/ExplorerPage";
import { Home } from "./pages/Home";
import { Antimicrobial } from "./pages/contentPages/Antimicrobial";
import { DataProtection } from "./pages/linkPages/DataProtection";
import { ExternalLinks } from "./pages/linkPages/ExternalLinks";
import { MicrobialCounts } from "./pages/contentPages/MicrobialCounts";
import { Methodology } from "./pages/methodology/Methodology";
import { EvaluationsPage } from "./evaluations/EvaluationsPage";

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
    /** `"data"` lists the page under the "Daten" dropdown instead of the top level. */
    group?: "data";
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
    { path: "", labelKey: "menu.home", Component: Home, inMenu: false },
    // Explorer datasets: one entry each, all served by ExplorerPage (`/explore/<dataset>/<view>`).
    {
        path: "explore/prevalence",
        labelKey: "menu.prevalence",
        Component: ExplorerPage,
        group: "data",
    },
    {
        path: "explore/resistance",
        labelKey: "menu.resistance",
        Component: ExplorerPage,
        group: "data",
    },
    {
        path: "explore/typing",
        labelKey: "menu.typing",
        Component: ExplorerPage,
        group: "data",
    },
    // Content pages, after the datasets in the Daten menu. Paths are the legacy
    // translator's LEGACY_ROUTES `newPath` values.
    {
        path: "microbial-counts",
        labelKey: "menu.microbialCounts",
        Component: MicrobialCounts,
        group: "data",
    },
    {
        path: "antimicrobial",
        labelKey: "menu.antimicrobial",
        Component: Antimicrobial,
        group: "data",
    },
    {
        path: "methodology",
        labelKey: "menu.methodology",
        Component: Methodology,
    },
    {
        path: "evaluations",
        labelKey: "menu.evaluations",
        Component: EvaluationsPage,
    },
    // Footer pages: routable, not in the menu.
    {
        path: "links",
        labelKey: "menu.links",
        Component: ExternalLinks,
        inMenu: false,
    },
    {
        path: "data-protection",
        labelKey: "menu.dataProtection",
        Component: DataProtection,
        inMenu: false,
    },
];

/** Pages the menu lists, in list order. */
export function menuPages(pages: readonly BuiltPage[]): BuiltPage[] {
    return pages.filter((page) => page.inMenu !== false);
}
