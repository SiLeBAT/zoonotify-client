import { LoadCache } from "../data/sliceCache";
import { fetchExplanations } from "../../pages/methodology/cmsData";
import { anchorOf } from "../../pages/methodology/sections";
import { Dataset, Language, View } from "../urlState";

export type MethodologyTarget =
    | { internal: true; to: { pathname: string; hash: string } }
    | { internal: false; href: string };

/**
 * The GRAPHS-section entry of the CMS `explanations` that describes each view, by title per
 * language (compared case-insensitively, like INFO_TITLES). Views not listed (the Resistance
 * table) link to the Methodology page as a whole.
 */
const GRAPH_TITLES: Record<string, { de: string; en: string }> = {
    prevalence: { de: "Prävalenzgraph", en: "Prevalence graph" },
    trend: {
        de: "Trendgraph (Antibiotikaresistenz)",
        en: "Trend graph (antibiotic resistance)",
    },
    substances: {
        de: "Substanzgraph (Antibiotikaresistenz)",
        en: "Substance graph (antibiotic resistance)",
    },
    multi: {
        de: "Mehrfachresistenzgraph (Antibiotikaresistenz)",
        en: "Multiple resistance (antibiotic resistance)",
    },
    typing: {
        de: "Erregercharakteristik (mikrobiologische Typisierung)",
        en: "Pathogen characteristics (microbial typing)",
    },
};

/** Key into GRAPH_TITLES for a view, or undefined. */
export function graphKey(dataset: Dataset, view: View): string | undefined {
    if (dataset === "prevalence") return "prevalence";
    if (dataset === "typing") return "typing";
    if (view === "trend" || view === "substances") return view;
    if (view === "multi-resistance") return "multi";
    return undefined;
}

const explanations = new LoadCache<
    Awaited<ReturnType<typeof fetchExplanations>>
>();

/**
 * The Methodology anchor of the view's graph entry, or undefined (no such entry, CMS failure).
 * Never throws; a failed load is not cached.
 */
export async function loadMethodologyAnchor(
    dataset: Dataset,
    view: View,
    language: Language
): Promise<string | undefined> {
    const key = graphKey(dataset, view);
    if (!key) return undefined;
    try {
        const entries = await explanations.get(language, async () => {
            const loaded = await fetchExplanations(language);
            if (!loaded) throw new Error("explanations not reachable");
            return loaded;
        });
        const wanted = GRAPH_TITLES[key][language].toLowerCase();
        const entry = entries?.find(
            (e) =>
                e.section === "GRAPHIKEN" &&
                e.title?.trim().toLowerCase() === wanted
        );
        return entry ? anchorOf(entry) : undefined;
    } catch {
        return undefined;
    }
}

export const clearMethodologyCache = (): void => explanations.clear();

/**
 * Where "Mehr in der Methodik →" leads: the Methodology page (with the view's anchor when it
 * is known) once built, else the current frontend's start page.
 */
export function methodologyTarget(
    builtPages: readonly { path: string }[],
    anchor?: string
): MethodologyTarget {
    return builtPages.some((p) => p.path === "methodology")
        ? {
              internal: true,
              to: {
                  pathname: "/methodology",
                  hash: anchor ? `#${anchor}` : "",
              },
          }
        : { internal: false, href: "/" };
}
