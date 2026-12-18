import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { ROUTER_BASENAME } from "../../app/shared/infrastructure/basePath";
import { BFR } from "../../app/shared/seo/useSeo";
import {
    LANG_PARAM,
    normalizeLanguage,
    SEO_LANGUAGES,
    SeoLanguage,
} from "../../app/shared/seo/seo.model";
import { useT } from "../i18n/useT";
import { BuiltPage } from "../pages";

const SITE = "ZooNotify";
const OG_LOCALE: Record<SeoLanguage, string> = { de: "de_DE", en: "en_GB" };

const trimSlash = (pathname: string): string =>
    pathname.length > 1 && pathname.endsWith("/")
        ? pathname.slice(0, -1)
        : pathname;

/**
 * The pages that publish data and so carry schema.org Dataset markup (what makes them eligible
 * for Google Dataset Search), as in the current frontend. Each has `datasetName` in `new/Seo`.
 */
export const DATASET_KEYS: readonly string[] = [
    "explore-prevalence",
    "explore-resistance",
    "microbial-counts",
];

/** Key of a page's copy in the `new/Seo` namespace. */
export const seoKeyOfPage = (page: BuiltPage): string =>
    page.seoKey ?? (page.path === "" ? "home" : page.path.replace(/\//g, "-"));

/**
 * The copy key of the route, or null for an unknown path (the 404 page). The
 * root is always "home": until the home page is built it shows the placeholder.
 * Other pages match their own path and everything below it.
 */
export function resolveSeoKey(
    pathname: string,
    pages: readonly BuiltPage[]
): string | null {
    const path = trimSlash(pathname);
    if (path === "/") return "home";
    const page = pages.find(
        (candidate) =>
            candidate.path !== "" &&
            (path === `/${candidate.path}` ||
                path.startsWith(`/${candidate.path}/`))
    );
    return page ? seoKeyOfPage(page) : null;
}

export interface Head {
    title: string;
    description: string;
    /** "noindex, follow" for the 404 page; null leaves the static tag alone. */
    robots: string | null;
    canonical: string | null;
    ogUrl: string | null;
    alternates: { hreflang: string; href: string }[];
    /** Dataset structured data for a page that publishes data; null elsewhere. */
    jsonLd: Record<string, unknown> | null;
}

interface HeadInput {
    /** The router's pathname: without the base path. */
    pathname: string;
    key: string | null;
    language: SeoLanguage;
    origin: string;
    /** "" at the root, "/new" below it. */
    basename: string;
    copy: (key: string) => string;
}

/**
 * Everything the document head says about a route. Unlike the current
 * frontend's useSeo this puts the base path into every absolute URL, so
 * /new/explore never advertises the current frontend's /explore.
 * Canonical carries only `lang`, never filter parameters.
 */
export function buildHead(input: HeadInput): Head {
    const { key, language, origin, basename, copy } = input;
    if (key === null) {
        return {
            title: `${copy("notFound.title")} — ${SITE}`,
            description: copy("notFound.description"),
            robots: "noindex, follow",
            canonical: null,
            ogUrl: null,
            alternates: [],
            jsonLd: null,
        };
    }
    const path = trimSlash(input.pathname);
    const url = `${origin}${basename}${path}`;
    const withLang = (lang: string): string => `${url}?${LANG_PARAM}=${lang}`;
    const title = copy(`${key}.title`);
    const description = copy(`${key}.description`);
    return {
        title: key === "home" ? title : `${title} — ${SITE}`,
        description,
        robots: null,
        canonical: withLang(language),
        ogUrl: withLang(language),
        alternates: [
            ...SEO_LANGUAGES.map((lang) => ({
                hreflang: lang,
                href: withLang(lang),
            })),
            { hreflang: "x-default", href: url },
        ],
        jsonLd: DATASET_KEYS.includes(key)
            ? {
                  "@context": "https://schema.org",
                  "@type": "Dataset",
                  name: copy(`${key}.datasetName`),
                  description,
                  url: withLang(language),
                  inLanguage: language,
                  isAccessibleForFree: true,
                  creator: BFR,
                  publisher: BFR,
                  spatialCoverage: { "@type": "Place", name: "Deutschland" },
                  // No `license` or `temporalCoverage`: claims about BfR's data this code
                  // cannot derive (the current frontend leaves them out for the same reason).
              }
            : null,
    };
}

const MANAGED = "data-seo-managed";
const JSON_LD_ID = "seo-json-ld";

function applyJsonLd(payload: Record<string, unknown> | null): void {
    const existing = document.getElementById(JSON_LD_ID);
    if (!payload) {
        existing?.remove();
        return;
    }
    const script =
        existing ??
        (() => {
            const created = document.createElement("script");
            created.id = JSON_LD_ID;
            created.type = "application/ld+json";
            created.setAttribute(MANAGED, "true");
            document.head.appendChild(created);
            return created;
        })();
    script.textContent = JSON.stringify(payload);
}

function upsert(selector: string, create: () => HTMLElement): HTMLElement {
    const existing = document.head.querySelector<HTMLElement>(selector);
    if (existing) return existing;
    const element = create();
    element.setAttribute(MANAGED, "true");
    document.head.appendChild(element);
    return element;
}

function setMeta(
    attr: "name" | "property",
    key: string,
    content: string
): void {
    upsert(`meta[${attr}="${key}"]`, () => {
        const meta = document.createElement("meta");
        meta.setAttribute(attr, key);
        return meta;
    }).setAttribute("content", content);
}

function setLink(rel: string, href: string, hreflang?: string): void {
    const selector = hreflang
        ? `link[rel="${rel}"][hreflang="${hreflang}"]`
        : `link[rel="${rel}"]`;
    upsert(selector, () => {
        const link = document.createElement("link");
        link.setAttribute("rel", rel);
        if (hreflang) link.setAttribute("hreflang", hreflang);
        return link;
    }).setAttribute("href", href);
}

/** The robots tag as the build shipped it (QA ships noindex), read once. */
let shippedRobots: string | null | undefined;
function shippedRobotsContent(): string | null {
    if (shippedRobots === undefined) {
        shippedRobots =
            document.head
                .querySelector('meta[name="robots"]')
                ?.getAttribute("content") ?? null;
    }
    return shippedRobots;
}

function applyRobots(robots: string | null): void {
    const shipped = shippedRobotsContent();
    const element = document.head.querySelector('meta[name="robots"]');
    // A route that is indexable leaves the build's own tag (noindex on QA) or
    // none at all; only the 404 page adds noindex, and never weakens a shipped one.
    const wanted =
        robots && shipped?.includes("noindex") ? shipped : robots ?? shipped;
    if (wanted === null) {
        element?.remove();
        return;
    }
    setMeta("name", "robots", wanted);
}

/**
 * Keeps <title>, description, canonical, hreflang alternates and og:* in step
 * with the route and language. Mounted once, in Layout.
 */
export function useNewSeo(pages: readonly BuiltPage[]): void {
    const { t, language } = useT("new/Seo");
    const { pathname } = useLocation();

    useEffect(() => {
        shippedRobotsContent();
        const lang = normalizeLanguage(language);
        const head = buildHead({
            pathname,
            key: resolveSeoKey(pathname, pages),
            language: lang,
            origin: window.location.origin,
            basename: ROUTER_BASENAME,
            copy: t,
        });
        document.title = head.title;
        setMeta("name", "description", head.description);
        applyRobots(head.robots);
        setMeta("property", "og:title", head.title);
        setMeta("property", "og:description", head.description);
        setMeta("property", "og:locale", OG_LOCALE[lang]);
        setMeta("name", "twitter:title", head.title);
        setMeta("name", "twitter:description", head.description);
        if (head.ogUrl) setMeta("property", "og:url", head.ogUrl);
        else document.head.querySelector('meta[property="og:url"]')?.remove();
        if (head.canonical) setLink("canonical", head.canonical);
        else document.head.querySelector('link[rel="canonical"]')?.remove();
        document.head
            .querySelectorAll('link[rel="alternate"][hreflang]')
            .forEach((link) => link.remove());
        head.alternates.forEach(({ hreflang, href }) =>
            setLink("alternate", href, hreflang)
        );
        applyJsonLd(head.jsonLd);
    }, [pathname, language, pages, t]);
}
