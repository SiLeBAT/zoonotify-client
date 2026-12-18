import { BuiltPage } from "../../pages";
import { buildHead, resolveSeoKey } from "../seo";

const Dummy = (): null => null;
const pages: BuiltPage[] = [
    { path: "explore", labelKey: "menu.explore", Component: Dummy },
    {
        path: "methods",
        labelKey: "menu.methods",
        Component: Dummy,
        seoKey: "m",
    },
];

describe("resolveSeoKey", () => {
    it("is home for the root, built or not", () => {
        expect(resolveSeoKey("/", [])).toBe("home");
    });

    it("names a built page by its path, or by its seoKey", () => {
        expect(resolveSeoKey("/explore", pages)).toBe("explore");
        expect(resolveSeoKey("/methods", pages)).toBe("m");
    });

    it("matches below a built page and ignores a trailing slash", () => {
        expect(resolveSeoKey("/explore/prevalence/", pages)).toBe("explore");
    });

    it("does not match a path that merely starts with the same letters", () => {
        expect(resolveSeoKey("/explorer", pages)).toBeNull();
        expect(resolveSeoKey("/nothing", pages)).toBeNull();
    });

    it("turns slashes of a nested path into dashes", () => {
        const nested: BuiltPage[] = [
            { path: "a/b", labelKey: "x", Component: Dummy },
        ];
        expect(resolveSeoKey("/a/b", nested)).toBe("a-b");
    });
});

describe("buildHead", () => {
    const copy = (key: string): string => `[${key}]`;
    const base = {
        origin: "https://qa.example",
        basename: "/new",
        language: "de" as const,
        copy,
    };

    it("puts the base path into canonical, alternates and og:url", () => {
        const head = buildHead({
            ...base,
            pathname: "/explore",
            key: "explore",
        });
        expect(head.canonical).toBe("https://qa.example/new/explore?lang=de");
        expect(head.ogUrl).toBe(head.canonical);
        expect(head.alternates).toEqual([
            { hreflang: "de", href: "https://qa.example/new/explore?lang=de" },
            { hreflang: "en", href: "https://qa.example/new/explore?lang=en" },
            { hreflang: "x-default", href: "https://qa.example/new/explore" },
        ]);
    });

    it("keeps the root URL's slash and works without a base path", () => {
        expect(
            buildHead({ ...base, pathname: "/", key: "home" }).canonical
        ).toBe("https://qa.example/new/?lang=de");
        expect(
            buildHead({ ...base, basename: "", pathname: "/", key: "home" })
                .canonical
        ).toBe("https://qa.example/?lang=de");
    });

    it("takes title and description from the page's own copy", () => {
        const head = buildHead({
            ...base,
            pathname: "/explore",
            key: "explore",
        });
        expect(head.title).toBe("[explore.title] — ZooNotify");
        expect(head.description).toBe("[explore.description]");
        expect(head.robots).toBeNull();
    });

    it("gives the home page its title without a site suffix", () => {
        expect(buildHead({ ...base, pathname: "/", key: "home" }).title).toBe(
            "[home.title]"
        );
    });

    it("marks an unknown route noindex, follow and gives it no canonical", () => {
        const head = buildHead({ ...base, pathname: "/x", key: null });
        expect(head.robots).toBe("noindex, follow");
        expect(head.title).toBe("[notFound.title] — ZooNotify");
        expect(head.canonical).toBeNull();
        expect(head.alternates).toEqual([]);
        expect(head.ogUrl).toBeNull();
    });
});

describe("buildHead structured data", () => {
    const base = {
        origin: "https://qa.example",
        basename: "/new",
        language: "en" as const,
        copy: (key: string): string => `[${key}]`,
    };

    it.each(["explore-prevalence", "explore-resistance", "microbial-counts"])(
        "%s carries Dataset markup in the page's language",
        (key) => {
            const head = buildHead({
                ...base,
                pathname: `/${key.replace("explore-", "explore/")}`,
                key,
            });
            expect(head.jsonLd).toMatchObject({
                "@type": "Dataset",
                name: `[${key}.datasetName]`,
                inLanguage: "en",
                isAccessibleForFree: true,
            });
            expect(head.jsonLd?.url).toBe(head.canonical);
        }
    );

    it("has none on other pages and the 404 page", () => {
        expect(
            buildHead({ ...base, pathname: "/evaluations", key: "evaluations" })
                .jsonLd
        ).toBeNull();
        expect(
            buildHead({ ...base, pathname: "/x", key: null }).jsonLd
        ).toBeNull();
    });

    it("holds only public facts: no internal host, no address", () => {
        const text = JSON.stringify(
            buildHead({
                ...base,
                pathname: "/microbial-counts",
                key: "microbial-counts",
            }).jsonLd
        );
        expect(text).not.toMatch(
            /localhost|\.internal|[\w.]+@[\w.]+|token|secret/i
        );
    });
});
