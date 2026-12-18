import layoutDe from "../../locales/de/new/Layout.json";
import layoutEn from "../../locales/en/new/Layout.json";
import seoDe from "../../locales/de/new/Seo.json";
import seoEn from "../../locales/en/new/Seo.json";
import { seoKeyOfPage } from "../shell/seo";
import { BUILT_PAGES, BuiltPage, menuPages } from "../pages";

const make = (path: string, inMenu?: boolean): BuiltPage => ({
    path,
    labelKey: `menu.${path}`,
    Component: () => null,
    inMenu,
});

describe("menuPages", () => {
    it("keeps list order and drops pages marked out of the menu", () => {
        const pages = [make("a"), make("b", false), make("c", true)];
        expect(menuPages(pages).map((p) => p.path)).toEqual(["a", "c"]);
    });
});

describe("BUILT_PAGES", () => {
    it("lists the datasets and content pages in the Daten menu in story order", () => {
        const data = menuPages(BUILT_PAGES)
            .filter((page) => page.group === "data")
            .map((page) => page.path);
        expect(data).toEqual([
            "explore/prevalence",
            "explore/resistance",
            "explore/typing",
            "microbial-counts",
            "antimicrobial",
        ]);
    });

    it("has unique paths", () => {
        const paths = BUILT_PAGES.map((page) => page.path);
        expect(new Set(paths).size).toBe(paths.length);
    });

    it.each([
        ["de", layoutDe],
        ["en", layoutEn],
    ])("has a menu label in %s for every page", (_language, catalogue) => {
        const labels = catalogue as unknown as { menu: Record<string, string> };
        const missing = BUILT_PAGES.map((page) =>
            page.labelKey.replace(/^menu\./, "")
        ).filter((key) => !labels.menu[key]);
        expect(missing).toEqual([]);
    });

    it.each([
        ["de", seoDe],
        ["en", seoEn],
    ])("has a title and description in %s for every page", (_l, catalogue) => {
        const copy = catalogue as unknown as Record<
            string,
            { title?: string; description?: string }
        >;
        const missing = BUILT_PAGES.filter((page) => {
            const entry = copy[seoKeyOfPage(page)];
            return !entry?.title || !entry?.description;
        }).map((page) => page.path);
        expect(missing).toEqual([]);
    });
});
