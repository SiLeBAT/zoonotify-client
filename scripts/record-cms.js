/**
 * Records the explorer's CMS answers from a CMS (QA by default) into e2e/new/recorded/, so the
 * Playwright suite can answer from them (e2e/new/support/cms.ts) without a CMS in CI.
 *
 *   npm run record:cms                      # QA, https://zoonotify-dev.bfr.berlin
 *   CMS_URL=https://host npm run record:cms # another CMS (the `/api` prefix is added)
 *
 * What is recorded lives in `recordings()` below: one entry per request the explorer makes, built
 * by `requestsFor*` from the SAME parameters the loaders send. The Jest test
 * scripts/__tests__/record-cms.test.js runs the real loaders and fails when they ask for
 * something this script would not record, so the two cannot drift apart.
 *
 * To record a NEW endpoint: add its request to `recordings()` (name = file name, `path` below
 * /api, `params` as the loader sends them), add the same request to the drift test, run the
 * script, commit the changed e2e/new/recorded/*.json, and serve it in specs with
 * `recorded(path, name, 200, query)` or the helpers in e2e/new/support/explorer.ts.
 *
 * Plain CommonJS with Node's fetch (Node 20+); no dependencies.
 */
const fs = require("fs");
const path = require("path");

const DEFAULT_CMS = "https://zoonotify-dev.bfr.berlin";
const OUT_DIR = path.resolve(__dirname, "..", "e2e", "new", "recorded");
const LANGUAGES = ["de", "en"];
/** Organisms whose slices are recorded: a large one and one with fewer filters set. */
const ORGANISMS = ["Salmonella spp.", "Campylobacter spp."];

const LOOKUPS = {
    microorganism: "microorganisms",
    superCategorySampleOrigin: "super-category-sample-origins",
    sampleOrigin: "sample-origins",
    samplingStage: "sampling-stages",
    matrixGroup: "matrix-groups",
    matrix: "matrices",
};
/** The Resistance dataset reads the same lookups plus the species. */
const RESISTANCE_LOOKUPS = { ...LOOKUPS, species: "species" };
const RESISTANCE_FIELDS = [
    "samplingYear",
    "resistenzrate",
    "anzahlGetesteterIsolate",
    "anzahlResistenterIsolate",
    "minKonfidenzintervall",
    "maxKonfidenzintervall",
];
const ROW_FIELDS = [
    "samplingYear",
    "numberOfSamples",
    "numberOfPositive",
    "percentageOfPositive",
    "ciMin",
    "ciMax",
];
const RELATIONS = [
    "superCategorySampleOrigin",
    "sampleOrigin",
    "samplingStage",
    "matrixGroup",
    "matrix",
];
const PAGE_SIZE = "8000";

/** Typing slices (datasets/typing/loader.ts): the organisms recorded and how each is filtered. */
const TYPING_ORGANISMS = [
    "Salmonella spp.",
    "Methicillin-resistant Staphylococcus aureus (MRSA)",
];
const TYPING_ROW_FIELDS = [
    "samplingYear",
    "numberOfIsolates",
    "numberOfIsolatesInSubgroup",
];
const TYPING_RELATIONS = [
    "typingSubgroup",
    "superCategorySampleOrigin",
    "sampleOrigin",
    "samplingStage",
    "matrixGroup",
    "matrix",
];
/** MRSA is charted by clonal group only (both locales' names are sent). */
const TYPING_FILTER = {
    "Methicillin-resistant Staphylococcus aureus (MRSA)": [
        ["filters[typing][name][$in][0]", "MRSA Clonal Complex"],
        ["filters[typing][name][$in][1]", "MRSA klonale Gruppe"],
    ],
};

const fields = (names) => names.map((n, i) => [`fields[${i}]`, n]);
const populateName = (relation) => [`populate[${relation}][fields][0]`, "name"];

/** Request of one lookup collection (what data/vocabulary.ts sends). */
function lookupRequest(endpoint, language) {
    return {
        path: endpoint,
        params: [
            ["locale", language],
            ...fields(["name"]),
            ["pagination[pageSize]", "900"],
        ],
    };
}

/** Request for the organism chips (datasets/prevalence/loader.ts). */
function organismsRequest(language) {
    return {
        path: "prevalences",
        params: [
            ["locale", language],
            ...fields(["samplingYear"]),
            populateName("microorganism"),
            ["pagination[pageSize]", PAGE_SIZE],
        ],
    };
}

/** Request for one organism's slice. */
function sliceRequest(documentId, language) {
    return {
        path: "prevalences",
        params: [
            ["locale", language],
            ["filters[microorganism][documentId][$eq]", documentId],
            ...fields(ROW_FIELDS),
            populateName("microorganism"),
            ...RELATIONS.map(populateName),
            ["pagination[pageSize]", PAGE_SIZE],
        ],
    };
}

/** Request for the typing organism chips (datasets/typing/loader.ts). */
function typingOrganismsRequest(language) {
    return {
        path: "typing-results",
        params: [
            ["locale", language],
            ...fields(["samplingYear"]),
            populateName("microorganism"),
            ["pagination[pageSize]", PAGE_SIZE],
        ],
    };
}

/** Request for the filter "i" texts (explorer/help/loadHelp.ts `loadInformations`). */
function informationsRequest(language) {
    return {
        path: "informations",
        params: [
            ["locale", language],
            ...fields(["title", "content"]),
            ["pagination[pageSize]", "100"],
        ],
    };
}

/** Request for one organism's typing slice. */
function typingSliceRequest(documentId, en, language) {
    return {
        path: "typing-results",
        params: [
            ["locale", language],
            ["filters[microorganism][documentId][$eq]", documentId],
            ...(TYPING_FILTER[en] || []),
            ...fields(TYPING_ROW_FIELDS),
            ...TYPING_RELATIONS.map(populateName),
            ["pagination[pageSize]", PAGE_SIZE],
        ],
    };
}

/** Request that counts one organism's resistance rows (datasets/resistance/loader.ts). */
function resistanceCountRequest(documentId) {
    return {
        path: "resistances",
        params: [
            ["filters[microorganism][documentId][$eq]", documentId],
            ...fields(["samplingYear"]),
            ["pagination[pageSize]", "1"],
        ],
    };
}

/** The single types behind the "?" panels (explorer/help/loadHelp.ts `fetchSingle`). */
const HELP_SINGLES = [
    "prevalence-information",
    "trend-information",
    "amr-page",
];
const helpRequest = (endpoint, language) => ({
    path: endpoint,
    params: [["locale", language]],
});

/**
 * The evaluations page (src/new/evaluations/loader.ts `evaluationsParams`). QA's evaluations
 * carry almost no diagrams, so they are recorded from EVALUATIONS_CMS_URL (default: the public
 * production CMS, read-only); `RECORD_ONLY=evaluations` records just these files.
 */
const EVALUATIONS_CMS = "https://zoonotify.bfr.berlin";
const evaluationsRequest = (language) => ({
    path: "evaluations",
    params: [
        ["locale", language],
        ...fields([
            "title",
            "description",
            "division",
            "microorganism",
            "category",
            "productionType",
            "matrix",
            "diagramType",
        ]),
        ["populate[diagram][fields][0]", "url"],
        ["populate[csv_data][fields][0]", "url"],
        ["pagination[pageSize]", "900"],
    ],
});

async function recordEvaluations() {
    const cms = (process.env.EVALUATIONS_CMS_URL || EVALUATIONS_CMS).replace(
        /\/+$/,
        ""
    );
    console.log(`Recording evaluations from ${cms}`);
    for (const language of LANGUAGES) {
        write(
            `evaluations-${language}`,
            await getJson(cms, evaluationsRequest(language))
        );
        write(
            `evaluation-information-${language}`,
            await getJson(cms, helpRequest("evaluation-information", language))
        );
    }
}

/** Request for one organism's resistance slice. */
function resistanceSliceRequest(documentId, language) {
    return {
        path: "resistances",
        params: [
            ["locale", language],
            ["filters[microorganism][documentId][$eq]", documentId],
            ...fields(RESISTANCE_FIELDS),
            populateName("antimicrobialSubstance"),
            populateName("specie"),
            ...RELATIONS.map(populateName),
            ["pagination[pageSize]", PAGE_SIZE],
        ],
    };
}

/** Request for one organism's multi-resistance rows (datasets/resistance/multi/loader.ts). */
function multiSliceRequest(documentId, language) {
    return {
        path: "multi-resistances",
        params: [
            ["locale", language],
            ["filters[microorganism][documentId][$eq]", documentId],
            ...fields([
                "samplingYear",
                "resistanceGroup",
                "anzahlIsolate",
                "anzahlGetesteterIsolate",
            ]),
            populateName("specie"),
            ...RELATIONS.map(populateName),
            ["pagination[pageSize]", PAGE_SIZE],
        ],
    };
}

/** Collections the home page's dataset tiles read (src/new/home/counts.ts). */
const HOME_COLLECTIONS = ["prevalences", "resistances", "typing-results"];
/** Only the Link Finder's newest-year probe reads this one. */
const HOME_PROBE_ONLY = ["multi-resistances"];
const homeBase = [
    ["locale", "en"],
    ...fields(["samplingYear"]),
    ["pagination[pageSize]", "1"],
];
/** Count-only request. */
const homeCountRequest = (collection) => ({
    path: collection,
    params: [...homeBase],
});
/** Sort-only request (also what the Link Finder's newest-year probe is answered by). */
const homeYearRequest = (collection, direction) => ({
    path: collection,
    params: [...homeBase, ["sort", `samplingYear:${direction}`]],
});

/** The home page's example queries (src/new/home/exampleQueries.json): one count-only request each. */
const HOME_EXAMPLES = require("../src/new/home/exampleQueries.json");
const EXAMPLE_FILTER_KEYS = [
    "superCategorySampleOrigin",
    "sampleOrigin",
    "samplingStage",
    "matrixGroup",
    "matrix",
    "species",
];
const inList = (relation, values) =>
    values.map((value, i) => [`filters[${relation}][name][$in][${i}]`, value]);
/** What src/new/home/exampleCount.ts sends for an example's URL. */
const homeExampleRequest = (url) => {
    const parsed = new URL(url, "https://example.org");
    const get = (key) => parsed.searchParams.get(key);
    const params = [
        ["locale", "en"],
        ...fields(["samplingYear"]),
        ["pagination[pageSize]", "1"],
    ];
    if (get("microorganism"))
        params.push(...inList("microorganism", [get("microorganism")]));
    for (const key of EXAMPLE_FILTER_KEYS)
        params.push(
            ...inList(
                key === "species" ? "specie" : key,
                parsed.searchParams.getAll(key)
            )
        );
    if (get("yearFrom"))
        params.push(["filters[samplingYear][$gte]", get("yearFrom")]);
    if (get("yearTo"))
        params.push(["filters[samplingYear][$lte]", get("yearTo")]);
    return {
        path: parsed.pathname.startsWith("/explore/resistance")
            ? "resistances"
            : "prevalences",
        params,
    };
};

/** What the Link Finder's official names read (src/app/link_finder/cms.ts), 100 rows a page. */
const FINDER_VALUE_COLLECTIONS = [
    "microorganisms",
    "species",
    "sample-types",
    "super-category-sample-origins",
    "sample-origins",
    "sampling-stages",
    "matrix-groups",
    "matrices",
    "antimicrobial-substances",
];
const FINDER_PAGE_SIZE = "100";
const pageParams = (page) => [
    ["pagination[pageSize]", FINDER_PAGE_SIZE],
    ["pagination[page]", String(page)],
];
const finderValueRequest = (collection, locale, page) => ({
    path: collection,
    params: [["locale", locale], ...fields(["name"]), ...pageParams(page)],
});
const finderAntibioticsRequest = (page) => ({
    path: "antibiotics",
    params: pageParams(page),
});
const finderTablesRequest = (page) => ({
    path: "resistance-tables",
    params: [
        ["locale", "de"],
        ["populate", "cut_offs.antibiotic"],
        ...pageParams(page),
    ],
});

/** Every page of a Link Finder collection, written as `finder-<name>-p<page>`; returns manifest rows. */
async function recordFinder(cms, name, requestOf, query) {
    const rows = [];
    for (let page = 1, pages = 1; page <= pages; page += 1) {
        const request = requestOf(page);
        const body = await getJson(cms, request);
        pages = body.meta?.pagination?.pageCount ?? 1;
        const file = `finder-${name}-p${page}`;
        write(file, body);
        rows.push({ path: request.path, query, page, file });
    }
    return rows;
}

async function recordHome(cms) {
    for (const collection of HOME_COLLECTIONS) {
        write(
            `home-count-${collection}`,
            await getJson(cms, homeCountRequest(collection))
        );
        for (const direction of ["asc", "desc"])
            write(
                `home-year-${direction}-${collection}`,
                await getJson(cms, homeYearRequest(collection, direction))
            );
    }
    for (const collection of HOME_PROBE_ONLY)
        write(
            `home-year-desc-${collection}`,
            await getJson(cms, homeYearRequest(collection, "desc"))
        );
    const finder = [];
    for (const collection of FINDER_VALUE_COLLECTIONS)
        for (const locale of LANGUAGES)
            finder.push(
                ...(await recordFinder(
                    cms,
                    `${collection}-${locale}`,
                    (page) => finderValueRequest(collection, locale, page),
                    { locale }
                ))
            );
    finder.push(
        ...(await recordFinder(
            cms,
            "antibiotics",
            finderAntibioticsRequest,
            {}
        ))
    );
    finder.push(
        ...(await recordFinder(cms, "resistance-tables", finderTablesRequest, {
            locale: "de",
        }))
    );
    const examples = [];
    for (const example of HOME_EXAMPLES) {
        const request = homeExampleRequest(example.url);
        write(`home-example-${example.id}`, await getJson(cms, request));
        examples.push({
            id: example.id,
            path: request.path,
            query: Object.fromEntries(request.params),
        });
    }
    write("home-manifest", {
        recordedAt: new Date().toISOString(),
        finder,
        examples,
    });
}

const slug = (name) =>
    name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/-$/, "");
const toUrl = (cms, { path: p, params }) =>
    `${cms}/api/${p}${
        params.length
            ? `?${params
                  .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
                  .join("&")}`
            : ""
    }`;

async function getJson(cms, request) {
    const url = toUrl(cms, request);
    const response = await fetch(url, {
        headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error(`${response.status} for ${url}`);
    return response.json();
}

function write(name, body) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(
        path.join(OUT_DIR, `${name}.json`),
        `${JSON.stringify(body)}\n`
    );
}

async function main() {
    if (process.env.RECORD_ONLY === "evaluations") {
        await recordEvaluations();
        return;
    }
    const cms = (process.env.CMS_URL || DEFAULT_CMS).replace(/\/+$/, "");
    console.log(`Recording from ${cms}`);
    const manifest = {
        recordedAt: new Date().toISOString(),
        cms,
        organisms: [],
        typingOrganisms: [],
        /** Every organism of the lookup, for the resistance chip counts. */
        microorganisms: [],
    };

    for (const language of LANGUAGES)
        for (const [key, endpoint] of Object.entries(RESISTANCE_LOOKUPS)) {
            const body = await getJson(cms, lookupRequest(endpoint, language));
            write(`lookup-${endpoint}-${language}`, body);
            if (key === "microorganism" && language === "en") {
                for (const row of body.data)
                    manifest.microorganisms.push({
                        en: row.name,
                        slug: slug(row.name),
                        documentId: row.documentId,
                    });
                for (const name of ORGANISMS) {
                    const hit = body.data.find((row) => row.name === name);
                    if (!hit)
                        throw new Error(`organism "${name}" is not in the CMS`);
                    manifest.organisms.push({
                        en: name,
                        slug: slug(name),
                        documentId: hit.documentId,
                    });
                }
                for (const name of TYPING_ORGANISMS) {
                    const hit = body.data.find((row) => row.name === name);
                    if (!hit)
                        throw new Error(`organism "${name}" is not in the CMS`);
                    manifest.typingOrganisms.push({
                        en: name,
                        slug: slug(name),
                        documentId: hit.documentId,
                    });
                }
            }
        }
    for (const language of LANGUAGES) {
        write(
            `prevalence-organisms-${language}`,
            await getJson(cms, organismsRequest(language))
        );
        for (const organism of manifest.organisms)
            write(
                `prevalence-slice-${organism.slug}-${language}`,
                await getJson(cms, sliceRequest(organism.documentId, language))
            );
    }
    for (const language of LANGUAGES) {
        write(
            `typing-organisms-${language}`,
            await getJson(cms, typingOrganismsRequest(language))
        );
        for (const organism of manifest.typingOrganisms)
            write(
                `typing-slice-${organism.slug}-${language}`,
                await getJson(
                    cms,
                    typingSliceRequest(
                        organism.documentId,
                        organism.en,
                        language
                    )
                )
            );
    }
    for (const language of LANGUAGES) {
        write(
            `informations-${language}`,
            await getJson(cms, informationsRequest(language))
        );
        for (const endpoint of HELP_SINGLES)
            write(
                `${endpoint}-${language}`,
                await getJson(cms, helpRequest(endpoint, language))
            );
    }
    for (const organism of manifest.microorganisms)
        write(
            `resistance-count-${organism.slug}`,
            await getJson(cms, resistanceCountRequest(organism.documentId))
        );
    for (const language of LANGUAGES)
        for (const organism of manifest.organisms)
            write(
                `resistance-slice-${organism.slug}-${language}`,
                await getJson(
                    cms,
                    resistanceSliceRequest(organism.documentId, language)
                )
            );
    for (const language of LANGUAGES)
        for (const organism of manifest.organisms)
            write(
                `multi-slice-${organism.slug}-${language}`,
                await getJson(
                    cms,
                    multiSliceRequest(organism.documentId, language)
                )
            );
    write(
        "data-import",
        await getJson(cms, { path: "data-import", params: [] })
    );
    write("explorer-manifest", manifest);
    await recordHome(cms);
    await recordEvaluations();
    console.log(`Wrote ${fs.readdirSync(OUT_DIR).length} files to ${OUT_DIR}`);
}

module.exports = {
    LANGUAGES,
    ORGANISMS,
    LOOKUPS,
    RESISTANCE_LOOKUPS,
    resistanceCountRequest,
    resistanceSliceRequest,
    multiSliceRequest,
    lookupRequest,
    organismsRequest,
    sliceRequest,
    typingOrganismsRequest,
    typingSliceRequest,
    TYPING_ORGANISMS,
    informationsRequest,
    evaluationsRequest,
    helpRequest,
    HELP_SINGLES,
    slug,
    HOME_COLLECTIONS,
    homeCountRequest,
    homeYearRequest,
    HOME_EXAMPLES,
    homeExampleRequest,
    FINDER_VALUE_COLLECTIONS,
    finderValueRequest,
    finderAntibioticsRequest,
    finderTablesRequest,
};

if (require.main === module) {
    main().catch((error) => {
        console.error(error.message);
        process.exit(1);
    });
}
