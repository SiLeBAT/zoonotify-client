import LZString from "lz-string";
import { BUILT_PAGES } from "../pages";
import {
    buildExplorerUrl,
    Combination,
    COMBINATION_DIMENSIONS,
    CombinationDimension,
    defaultView,
    emptyExplorerState,
    ExplorerUrlState,
    FILTER_KEYS,
    FilterKey,
    Language,
    serializeCombination,
    Vocabulary,
    View,
} from "../explorer/urlState";
import {
    Dropped,
    Ignored,
    looksLikeDocumentId,
    resolveOrganismLabel,
    resolveValue,
    splitCommaList,
} from "./resolve";
import {
    findLegacyRoute,
    isBuilt,
    LegacyRoute,
    ZOONOTIFY_HOSTS,
} from "./routes";

/** Most picks the explorer takes (combinations; trend substances). The rest are dropped and reported. */
export const MAX_PICKS = 8;

export interface TranslateOptions {
    /** The app's own origin, e.g. `https://zoonotify-dev.bfr.berlin` (no trailing slash). */
    origin: string;
    /** The app's base path, e.g. `/new` (`""` at the root). */
    basePath?: string;
    /** Where links to pages the new frontend has not built stay: the current frontend's base path. Default `""` (`/`). */
    currentFrontendBasePath?: string;
    /** The shared list of built pages. Default `BUILT_PAGES`. */
    builtPages?: readonly { path: string }[];
    /** Both-language vocabulary. Without it names pass through as written and documentIds are dropped. */
    vocabulary?: Vocabulary;
    /** The data's full year range: equal years are left out of the explorer URL. */
    yearDefaults?: { yearFrom?: number; yearTo?: number };
}

export interface RouterLocation {
    pathname: string;
    search: string;
    hash: string;
}

interface Common {
    /** Values the explorer cannot use (stale ids, unknown names, picks over the cap). Feeds its notice. */
    dropped: Dropped[];
    /** Things consciously not carried over. */
    ignored: Ignored[];
}

export type LegacyUrlResult =
    /** Not ZooNotify's (other host, `/cms/uploads/...`, unknown path, `mailto:`): `href` is the input, untouched. */
    | ({ kind: "external"; href: string } & Common)
    /** ZooNotify's, but the target page is not built: `href` is the current frontend's URL. */
    | ({ kind: "current"; href: string } & Common)
    /** Rewritten: `href` is absolute (app origin + base path), `to` is for the router. */
    | ({
          kind: "new";
          href: string;
          to: RouterLocation;
          route: LegacyRoute;
          /** Set for explorer links. */
          state?: ExplorerUrlState;
      } & Common);

const YEAR = /^\d{1,4}$/;
const toLang = (v: string | null | undefined): Language | undefined =>
    v === "de" || v === "en" ? v : undefined;
const hasOwn = (o: object, k: string): boolean =>
    Object.prototype.hasOwnProperty.call(o, k);

interface Ctx extends Common {
    vocab?: Vocabulary;
}

/** Legacy filter parameter -> explorer filter. */
const PARAM_TO_FILTER: Record<string, FilterKey> = {
    specie: "species",
    superCategorySampleOrigin: "superCategorySampleOrigin",
    sampleOrigin: "sampleOrigin",
    samplingStage: "samplingStage",
    matrixGroup: "matrixGroup",
    matrix: "matrix",
};

/** `?s=` short keys (substance payload) and long keys (multi payload) -> legacy filter name. */
const PAYLOAD_KEYS: Record<string, string> = {
    y: "samplingYear",
    a: "antimicrobialSubstance",
    s: "specie",
    u: "superCategorySampleOrigin",
    o: "sampleOrigin",
    g: "samplingStage",
    mG: "matrixGroup",
    m: "matrix",
    samplingYear: "samplingYear",
    antimicrobialSubstance: "antimicrobialSubstance",
    specie: "specie",
    superCategorySampleOrigin: "superCategorySampleOrigin",
    sampleOrigin: "sampleOrigin",
    samplingStage: "samplingStage",
    matrixGroup: "matrixGroup",
    matrix: "matrix",
};

const dropFor = (
    ctx: Ctx,
    key: string,
    value: string,
    reason: Dropped["reason"]
): void => {
    ctx.dropped.push({ key, value, reason });
};

const names = (ctx: Ctx, key: FilterKey, values: string[]): string[] => {
    const out: string[] = [];
    for (const raw of values) {
        const value = raw.trim();
        if (!value) continue;
        const r = resolveValue(ctx.vocab, key, value);
        if (!r.ok) dropFor(ctx, key, value, r.reason);
        else if (!out.includes(r.name)) out.push(r.name);
    }
    return out;
};

const commaList = (ctx: Ctx, key: FilterKey, raw: string): string[] =>
    splitCommaList(
        raw,
        (v) => !!ctx.vocab?.[key] && resolveValue(ctx.vocab, key, v).ok
    );

/** `samplingYear` values -> min-max. Scattered years are written as the range; that is reported as ignored. */
const yearRange = (
    ctx: Ctx,
    values: string[]
): { yearFrom: number; yearTo: number } | undefined => {
    const years: number[] = [];
    for (const raw of values) {
        const v = raw.trim();
        if (!v) continue;
        if (YEAR.test(v)) years.push(Number(v));
        else dropFor(ctx, "samplingYear", v, "invalid");
    }
    if (!years.length) return undefined;
    const sorted = Array.from(new Set(years)).sort((a, b) => a - b);
    const yearFrom = sorted[0];
    const yearTo = sorted[sorted.length - 1];
    if (sorted.length !== yearTo - yearFrom + 1) {
        ctx.ignored.push({
            key: "samplingYear",
            value: sorted.join(","),
            reason: "scattered-years",
        });
    }
    return { yearFrom, yearTo };
};

const pickYear = (ctx: Ctx, raw: unknown): number | undefined => {
    if (raw === undefined || raw === null || raw === "") return undefined;
    const v = String(raw).trim();
    if (YEAR.test(v)) return Number(v);
    dropFor(ctx, "year", v, "invalid");
    return undefined;
};

const substanceCodes = (ctx: Ctx, values: string[]): string[] => {
    const out: string[] = [];
    for (const raw of values) {
        const value = raw.trim();
        if (!value) continue;
        const codes = ctx.vocab?.substance;
        const code = codes
            ? codes.find((c) => c.toUpperCase() === value.toUpperCase())
            : looksLikeDocumentId(value)
            ? undefined
            : value;
        if (code === undefined) {
            dropFor(
                ctx,
                "substance",
                value,
                codes ? "unresolved" : "needs-vocabulary"
            );
        } else if (!out.includes(code)) out.push(code);
    }
    return out;
};

/** Substances only matter to the trend view; there the first MAX_PICKS stay and the rest are reported. */
const setSubstances = (
    ctx: Ctx,
    state: ExplorerUrlState,
    values: string[]
): void => {
    if (!values.length) return;
    if (state.view !== "trend") {
        ctx.ignored.push({
            key: "substance",
            value: values.join(","),
            reason: "substances-unused",
        });
        return;
    }
    const codes = substanceCodes(ctx, values);
    state.substances = codes.slice(0, MAX_PICKS);
    for (const c of codes.slice(MAX_PICKS))
        dropFor(ctx, "substance", c, "over-cap");
};

/** Layouts of a legacy combination key: the dimensions in order, `|`-joined documentIds (or names). */
const RESISTANCE_LAYOUTS: Record<number, CombinationDimension[]> = {
    6: [...COMBINATION_DIMENSIONS],
    5: COMBINATION_DIMENSIONS.slice(1),
};
const TYPING_LAYOUT: CombinationDimension[] = [
    "sampleOrigin",
    "matrix",
    "samplingStage",
];

const resolveCombinationKey = (
    ctx: Ctx,
    key: string,
    layout: (parts: number) => CombinationDimension[] | undefined
): Combination | undefined => {
    const parts = key.split("|").map((p) => (p.trim() === "-" ? "" : p.trim()));
    const dims = layout(parts.length);
    if (!dims) {
        dropFor(ctx, "combination", key, "invalid");
        return undefined;
    }
    const out: Record<string, string> = {};
    for (const d of COMBINATION_DIMENSIONS) {
        if (d === "species" && !dims.includes("species")) continue;
        out[d] = "";
    }
    let reason: Dropped["reason"] | undefined;
    dims.forEach((d, i) => {
        const v = parts[i];
        if (!v) return;
        const r = resolveValue(ctx.vocab, d, v);
        if (!r.ok) reason = reason === "unresolved" ? reason : r.reason;
        else if (r.name.includes("~")) reason = "unresolved";
        else out[d] = r.name;
    });
    if (reason) {
        dropFor(ctx, "combination", key, reason);
        return undefined;
    }
    return out as unknown as Combination;
};

/** Only the substance graph (and prevalence lines) cap picks; stacked bars (multi, typing) take any number. */
const combinationCap = (state: ExplorerUrlState): number =>
    state.dataset === "resistance" && state.view === "substances"
        ? MAX_PICKS
        : Infinity;

const setCombinations = (
    ctx: Ctx,
    state: ExplorerUrlState,
    keys: string[],
    layout: (parts: number) => CombinationDimension[] | undefined
): void => {
    const seen = new Set<string>();
    for (const key of keys) {
        if (!key.trim()) continue;
        const c = resolveCombinationKey(ctx, key, layout);
        if (!c) continue;
        const id = serializeCombination(c);
        if (seen.has(id)) continue;
        seen.add(id);
        if (state.combinations.length >= combinationCap(state)) {
            dropFor(ctx, "combination", key, "over-cap");
        } else state.combinations.push(c);
    }
};

const setOrganism = (
    ctx: Ctx,
    state: ExplorerUrlState,
    values: string[],
    useLabels: boolean
): void => {
    const [first, ...rest] = values.map((v) => v.trim()).filter(Boolean);
    if (first === undefined) return;
    const r = useLabels
        ? resolveOrganismLabel(ctx.vocab, first)
        : resolveValue(ctx.vocab, "microorganism", first);
    if (r.ok) state.organism = r.name;
    else dropFor(ctx, "microorganism", first, r.reason);
    for (const extra of rest)
        ctx.ignored.push({
            key: "microorganism",
            value: extra,
            reason: "extra-organism",
        });
};

const setYears = (
    ctx: Ctx,
    state: ExplorerUrlState,
    values: string[]
): void => {
    const range = yearRange(ctx, values);
    if (range) Object.assign(state, range);
};

const readPrevalence = (
    ctx: Ctx,
    params: URLSearchParams
): ExplorerUrlState => {
    const state = emptyExplorerState("prevalence");
    setOrganism(ctx, state, params.getAll("microorganism"), false);
    for (const key of FILTER_KEYS) {
        if (key === "species") continue;
        state.filters[key] = names(ctx, key, params.getAll(key));
    }
    setYears(ctx, state, params.getAll("samplingYear"));
    for (const v of params.getAll("chartMicro"))
        ctx.ignored.push({
            key: "chartMicro",
            value: v,
            reason: "chart-organism",
        });
    return state;
};

const RESISTANCE_VIEWS: Record<string, View> = {
    trend: "trend",
    substance: "substances",
    multi: "multi-resistance",
};
const resistanceView = (v: string | null | undefined): View =>
    v && hasOwn(RESISTANCE_VIEWS, v)
        ? RESISTANCE_VIEWS[v]
        : defaultView("resistance");

interface Payload {
    m: string;
    v?: unknown;
    l?: unknown;
    f?: unknown;
    y?: unknown;
    c?: unknown;
}

const decodePayload = (s: string): Payload | undefined => {
    try {
        const json = LZString.decompressFromEncodedURIComponent(s);
        const p: unknown = json ? JSON.parse(json) : undefined;
        return p &&
            typeof p === "object" &&
            typeof (p as Payload).m === "string"
            ? (p as Payload)
            : undefined;
    } catch {
        return undefined;
    }
};

const strings = (v: unknown): string[] =>
    Array.isArray(v) ? v.map((x) => String(x)) : [];

const readPayload = (ctx: Ctx, p: Payload): ExplorerUrlState => {
    // Like the shell: a payload that is not `multi` is the substance graph.
    const state = emptyExplorerState(
        "resistance",
        p.v === "multi" ? "multi-resistance" : "substances"
    );
    setOrganism(ctx, state, [p.m], true);
    const legacy: Record<string, string[]> = {};
    if (p.f && typeof p.f === "object") {
        for (const [k, v] of Object.entries(p.f as Record<string, unknown>)) {
            if (hasOwn(PAYLOAD_KEYS, k)) legacy[PAYLOAD_KEYS[k]] = strings(v);
        }
    }
    for (const [param, key] of Object.entries(PARAM_TO_FILTER)) {
        state.filters[key] = names(ctx, key, legacy[param] ?? []);
    }
    setYears(ctx, state, legacy.samplingYear ?? []);
    if (state.view === "substances")
        setSubstances(ctx, state, legacy.antimicrobialSubstance ?? []);
    const year = pickYear(ctx, p.y);
    if (year !== undefined) state.year = year;
    setCombinations(ctx, state, strings(p.c), (n) => RESISTANCE_LAYOUTS[n]);
    return state;
};

const readResistance = (
    ctx: Ctx,
    params: URLSearchParams
): ExplorerUrlState => {
    const state = emptyExplorerState(
        "resistance",
        resistanceView(params.get("view"))
    );
    setOrganism(ctx, state, params.getAll("microorganism").slice(0, 1), true);
    // The plain multi-resistance link restored no filters, so none are read for it.
    if (state.view === "multi-resistance") return state;
    for (const [param, key] of Object.entries(PARAM_TO_FILTER)) {
        const raw = params.get(param);
        if (raw) state.filters[key] = names(ctx, key, commaList(ctx, key, raw));
    }
    const years = params.get("samplingYear");
    if (years) setYears(ctx, state, years.split(","));
    const subs = params.get("antimicrobialSubstance");
    if (subs) setSubstances(ctx, state, subs.split(","));
    return state;
};

const readTyping = (ctx: Ctx, params: URLSearchParams): ExplorerUrlState => {
    const state = emptyExplorerState("typing");
    setOrganism(ctx, state, params.getAll("microorganism").slice(0, 1), true);
    for (const key of FILTER_KEYS) {
        if (key === "species") continue;
        const raw = params.get(key);
        if (raw) state.filters[key] = names(ctx, key, commaList(ctx, key, raw));
    }
    const year = pickYear(ctx, params.get("year"));
    if (year !== undefined) state.year = year;
    const keys = params.getAll("combination");
    if (keys.length > 0 && keys.every((k) => k === "")) {
        ctx.ignored.push({
            key: "combination",
            value: "",
            reason: "nothing-shown",
        });
    }
    setCombinations(ctx, state, keys, (n) =>
        n === 3 ? TYPING_LAYOUT : undefined
    );
    return state;
};

const readExplorer = (
    ctx: Ctx,
    route: LegacyRoute,
    params: URLSearchParams
): ExplorerUrlState => {
    if (route.path === "/prevalence") return readPrevalence(ctx, params);
    if (route.path === "/microbial-typing") return readTyping(ctx, params);
    const s = params.get("s");
    if (s) {
        const payload = decodePayload(s);
        if (payload) {
            const state = readPayload(ctx, payload);
            // `l` wins over `lang`.
            state.lang = toLang(
                typeof payload.l === "string" ? payload.l : null
            );
            return state;
        }
        dropFor(ctx, "s", s, "unreadable");
    }
    return readResistance(ctx, params);
};

const empty = (): Common => ({ dropped: [], ignored: [] });

/**
 * Translate any current-frontend URL (absolute on a ZooNotify host, root-relative or relative) into
 * the new frontend's. Pure; never throws for hostile input. See notes/translator.md.
 */
export const translateLegacyUrl = (
    input: string,
    options: TranslateOptions
): LegacyUrlResult => {
    const external = (): LegacyUrlResult => ({
        kind: "external",
        href: input,
        ...empty(),
    });
    const text = input.trim();
    if (!text || text.startsWith("#")) return external();
    const hasHost = /^(?:https?:)?\/\//i.test(text);
    if (!hasHost && /^[a-z][a-z0-9+.-]*:/i.test(text)) return external();

    let url: URL;
    try {
        url = new URL(text, "http://legacy.invalid/");
    } catch {
        return external();
    }
    if (hasHost) {
        if (
            !/^https?:$/.test(url.protocol) ||
            url.port !== "" ||
            !ZOONOTIFY_HOSTS.includes(url.hostname.toLowerCase())
        )
            return external();
    }
    const route = findLegacyRoute(url.pathname);
    if (!route) return external();

    const trim = (p: string | undefined): string =>
        (p ?? "").replace(/\/+$/, "");
    const base = trim(options.basePath);
    const ctx: Ctx = { vocab: options.vocabulary, ...empty() };
    const params = url.searchParams;

    const current = (): LegacyUrlResult => ({
        kind: "current",
        href: `${options.origin}${trim(options.currentFrontendBasePath)}${
            url.pathname
        }${url.search}${url.hash}`,
        ...empty(),
    });
    if (!isBuilt(options.builtPages ?? BUILT_PAGES, route)) return current();

    const lang = toLang(params.get("lang")) ?? toLang(params.get("locale"));
    const finish = (
        to: RouterLocation,
        state?: ExplorerUrlState
    ): LegacyUrlResult => ({
        kind: "new",
        href: `${options.origin}${base}${to.pathname}${to.search}${to.hash}`,
        to,
        route,
        ...(state ? { state } : {}),
        dropped: ctx.dropped,
        ignored: ctx.ignored,
    });

    if (route.kind === "explorer") {
        const state = readExplorer(ctx, route, params);
        state.lang = state.lang ?? lang;
        const built = buildExplorerUrl(state, {
            defaults: options.yearDefaults,
        });
        return finish(
            { pathname: built.pathname, search: built.search, hash: "" },
            state
        );
    }
    return finish({
        pathname: `/${route.newPath}`,
        search:
            route.query === "all" ? url.search : lang ? `?lang=${lang}` : "",
        hash: url.hash,
    });
};
