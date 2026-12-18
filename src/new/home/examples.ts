import data from "./exampleQueries.json";

/** The three stages of "Entlang der Lebensmittelkette", in food-chain order. */
export const STAGES = ["feed", "animals", "food"] as const;
export type Stage = (typeof STAGES)[number];

export interface Example {
    /** Key of the label in `new/Home` (`chain.examples.<id>`). */
    id: string;
    stage: Stage;
    dataset: "prevalence" | "resistance";
    /** Explorer path and query with English names; no `lang` (the link adds the visitor's). */
    url: string;
}

interface StoredExample {
    id: string;
    stage: string;
    url: string;
}

/**
 * Production's welcome sample queries (prevalence and resistance ones), translated to explorer URLs
 * by the legacy URL translator and kept here: examples.test.ts checks each against the translator.
 */
export const EXAMPLES: readonly Example[] = (data as StoredExample[]).map(
    (example) => ({
        ...example,
        stage: example.stage as Stage,
        dataset: example.url.startsWith("/explore/resistance")
            ? "resistance"
            : "prevalence",
    })
);

/** `pathname` and `search` (with the leading `?`) of a stored URL. */
export function splitUrl(url: string): { pathname: string; search: string } {
    const at = url.indexOf("?");
    return at < 0
        ? { pathname: url, search: "" }
        : { pathname: url.slice(0, at), search: url.slice(at) };
}
