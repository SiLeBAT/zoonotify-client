import { FILTER_KEYS, FilterKey, TOKENS, TOKEN_ALIASES } from "./tokens";
import { Selection } from "./model";

export type Language = "de" | "en";

/** Everything selected: the default, and what no parameter means. */
export const ALL: Selection = Object.fromEntries(
    FILTER_KEYS.map((key) => [key, [...TOKENS[key]]])
) as unknown as Selection;

/**
 * Reads `?division=TIERE,LEBENSMITTEL&...&lang=de`, the format production's links use.
 * A missing parameter, or one with no known code left, selects everything; an empty one
 * (`matrix=`, written by this page) selects nothing.
 */
export function parseEvaluationsSearch(search: string): {
    selection: Selection;
    lang?: Language;
} {
    const params = new URLSearchParams(search);
    const selection = { ...ALL } as Selection;
    for (const key of FILTER_KEYS) {
        const raw = params.get(key);
        if (raw === null) continue;
        if (raw === "") {
            selection[key] = [];
            continue;
        }
        const known = TOKENS[key];
        const wanted = raw
            .split(",")
            .map((code) => TOKEN_ALIASES[code] ?? code);
        const kept = known.filter((code) => wanted.includes(code));
        if (kept.length > 0) selection[key] = kept;
    }
    const lang = params.get("lang") ?? params.get("locale");
    return {
        selection,
        lang: lang === "de" || lang === "en" ? lang : undefined,
    };
}

const isAll = (key: FilterKey, values: readonly string[]): boolean =>
    values.length === TOKENS[key].length &&
    TOKENS[key].every((code) => values.includes(code));

/** The query string for a selection: only narrowed filters, then `lang`. */
export function buildEvaluationsSearch(
    selection: Selection,
    lang: Language
): string {
    const parts: string[] = [];
    for (const key of FILTER_KEYS) {
        const values = TOKENS[key].filter((code) =>
            selection[key].includes(code)
        );
        if (!isAll(key, values)) parts.push(`${key}=${values.join(",")}`);
    }
    parts.push(`lang=${lang}`);
    return `?${parts.join("&")}`;
}
