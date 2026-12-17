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
    const cms = (process.env.CMS_URL || DEFAULT_CMS).replace(/\/+$/, "");
    console.log(`Recording from ${cms}`);
    const manifest = {
        recordedAt: new Date().toISOString(),
        cms,
        organisms: [],
        typingOrganisms: [],
    };

    for (const language of LANGUAGES)
        for (const [key, endpoint] of Object.entries(LOOKUPS)) {
            const body = await getJson(cms, lookupRequest(endpoint, language));
            write(`lookup-${endpoint}-${language}`, body);
            if (key === "microorganism" && language === "en")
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
            if (key === "microorganism" && language === "en")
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
    write(
        "data-import",
        await getJson(cms, { path: "data-import", params: [] })
    );
    write("explorer-manifest", manifest);
    console.log(`Wrote ${fs.readdirSync(OUT_DIR).length} files to ${OUT_DIR}`);
}

module.exports = {
    LANGUAGES,
    ORGANISMS,
    LOOKUPS,
    lookupRequest,
    organismsRequest,
    sliceRequest,
    typingOrganismsRequest,
    typingSliceRequest,
    TYPING_ORGANISMS,
    slug,
};

if (require.main === module) {
    main().catch((error) => {
        console.error(error.message);
        process.exit(1);
    });
}
