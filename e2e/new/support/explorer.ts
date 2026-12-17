import fs from "fs";
import path from "path";
import { Locator, Page } from "@playwright/test";
import { CmsRecording, recorded } from "./cms";
import { Language } from "./visit";

/** What scripts/record-cms.js recorded (organisms with their documentIds at record time). */
interface Manifest {
    recordedAt: string;
    organisms: { en: string; slug: string; documentId: string }[];
    /** Every organism of the lookup (the resistance chip counts are recorded per organism). */
    microorganisms: { en: string; slug: string; documentId: string }[];
}

const manifest = (): Manifest =>
    JSON.parse(
        fs.readFileSync(
            path.resolve(__dirname, "..", "recorded", "explorer-manifest.json"),
            "utf8"
        )
    );

/** The lookups the prevalence dataset reads (same endpoints as the recording script). */
const LOOKUP_ENDPOINTS = [
    "microorganisms",
    "super-category-sample-origins",
    "sample-origins",
    "sampling-stages",
    "matrix-groups",
    "matrices",
];

/**
 * Every CMS answer the Prevalence explorer needs, from e2e/new/recorded/: lookups and chips in
 * both languages, the recorded organisms' slices, the data-import date. Serve with
 * `cms.serve(prevalenceRecordings())`; pass overrides AFTER it (later routes win).
 */
export function prevalenceRecordings(): CmsRecording[] {
    const list: CmsRecording[] = [recorded("/api/data-import", "data-import")];
    for (const language of ["de", "en"] as const) {
        for (const endpoint of LOOKUP_ENDPOINTS)
            list.push(
                recorded(
                    `/api/${endpoint}`,
                    `lookup-${endpoint}-${language}`,
                    200,
                    {
                        locale: language,
                    }
                )
            );
        list.push(
            recorded(
                "/api/prevalences",
                `prevalence-organisms-${language}`,
                200,
                {
                    locale: language,
                    "filters[microorganism][documentId][$eq]": null,
                }
            )
        );
        for (const organism of manifest().organisms)
            list.push(
                recorded(
                    "/api/prevalences",
                    `prevalence-slice-${organism.slug}-${language}`,
                    200,
                    {
                        locale: language,
                        "filters[microorganism][documentId][$eq]":
                            organism.documentId,
                    }
                )
            );
    }
    return list;
}

/**
 * Every CMS answer the Resistance explorer needs: the prevalence lookups plus species, one count
 * per organism (the chips), the recorded organisms' slices in both languages, the data-import
 * date. Serve with `cms.serve(resistanceRecordings())`.
 */
export function resistanceRecordings(): CmsRecording[] {
    const list: CmsRecording[] = [
        recorded("/api/data-import", "data-import"),
        // The chip counts: one row requested per organism, the total is the answer.
        ...manifest().microorganisms.map((organism) =>
            recorded(
                "/api/resistances",
                `resistance-count-${organism.slug}`,
                200,
                {
                    "filters[microorganism][documentId][$eq]":
                        organism.documentId,
                    "pagination[pageSize]": "1",
                }
            )
        ),
    ];
    for (const language of ["de", "en"] as const) {
        for (const endpoint of [...LOOKUP_ENDPOINTS, "species"])
            list.push(
                recorded(
                    `/api/${endpoint}`,
                    `lookup-${endpoint}-${language}`,
                    200,
                    { locale: language }
                )
            );
        for (const organism of manifest().organisms)
            list.push(
                recorded(
                    "/api/resistances",
                    `resistance-slice-${organism.slug}-${language}`,
                    200,
                    {
                        locale: language,
                        "filters[microorganism][documentId][$eq]":
                            organism.documentId,
                    }
                )
            );
    }
    return list;
}

/** A recording for the slice request of any organism, for failure and delay overrides. */
export function sliceRequest(language: Language): CmsRecording["query"] {
    return {
        locale: language,
        "filters[microorganism][documentId][$eq]": /./,
    };
}

/**
 * The place the filters are in: the rail from 900 px, else the full-screen filter page, which
 * this opens first (the bottom bar's button below 640 px, the header link between).
 */
export async function openFilters(
    page: Page,
    filterButtonName: RegExp
): Promise<Locator> {
    const width = page.viewportSize()?.width ?? 1280;
    if (width >= 900) return page.getByRole("complementary");
    await page.getByRole("button", { name: filterButtonName }).first().click();
    return page.getByRole("dialog");
}

/**
 * Every CMS answer the Typing explorer needs: lookups and chips in both languages, the recorded
 * typing organisms' slices (Salmonella spp., MRSA), the data-import date. Serve with
 * `cms.serve(typingRecordings())`.
 */
export function typingRecordings(): CmsRecording[] {
    const list: CmsRecording[] = [recorded("/api/data-import", "data-import")];
    const typing = (
        JSON.parse(
            fs.readFileSync(
                path.resolve(
                    __dirname,
                    "..",
                    "recorded",
                    "explorer-manifest.json"
                ),
                "utf8"
            )
        ) as { typingOrganisms: Manifest["organisms"] }
    ).typingOrganisms;
    for (const language of ["de", "en"] as const) {
        for (const endpoint of LOOKUP_ENDPOINTS)
            list.push(
                recorded(
                    `/api/${endpoint}`,
                    `lookup-${endpoint}-${language}`,
                    200,
                    { locale: language }
                )
            );
        list.push(
            recorded(
                "/api/typing-results",
                `typing-organisms-${language}`,
                200,
                {
                    locale: language,
                    "filters[microorganism][documentId][$eq]": null,
                }
            )
        );
        for (const organism of typing)
            list.push(
                recorded(
                    "/api/typing-results",
                    `typing-slice-${organism.slug}-${language}`,
                    200,
                    {
                        locale: language,
                        "filters[microorganism][documentId][$eq]":
                            organism.documentId,
                    }
                )
            );
    }
    return list;
}

/** The CMS texts behind the "?" panels that QA has (Prevalence, Trend and the amr-page tooltips). */
export function helpRecordings(): CmsRecording[] {
    return (["de", "en"] as const).flatMap((locale) => [
        recorded("/api/informations", `informations-${locale}`, 200, {
            locale,
        }),
        // "Mehr in der Methodik" resolves the view's anchor from the explanations.
        recorded("/api/explanations", `explanations-prod-${locale}`, 200, {
            locale,
        }),
        ...["prevalence-information", "trend-information", "amr-page"].map(
            (endpoint) =>
                recorded(`/api/${endpoint}`, `${endpoint}-${locale}`, 200, {
                    locale,
                })
        ),
    ]);
}

/**
 * Everything `resistanceRecordings()` serves plus the multi-resistance rows of the recorded
 * organisms in both languages (the Multi-resistance view loads them when it opens).
 */
export function multiResistanceRecordings(): CmsRecording[] {
    const list = resistanceRecordings();
    for (const language of ["de", "en"] as const)
        for (const organism of manifest().organisms)
            list.push(
                recorded(
                    "/api/multi-resistances",
                    `multi-slice-${organism.slug}-${language}`,
                    200,
                    {
                        locale: language,
                        "filters[microorganism][documentId][$eq]":
                            organism.documentId,
                    }
                )
            );
    return list;
}
