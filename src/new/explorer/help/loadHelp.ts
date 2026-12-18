import { CmsError, cmsGet, fieldParams } from "../data/cms";
import { cmsGetList } from "../data/list";
import { LoadCache } from "../data/sliceCache";
import { Dataset, Language, View } from "../urlState";
import { helpSourceFor, InformationEntry } from "./helpSources";

/** What a "?" panel shows; every part may be missing. */
export interface HelpText {
    /** The `amr-page` tooltip: the lead line. */
    lead?: string;
    /** The CMS title of the information text. */
    title?: string;
    /** The Markdown body. */
    body?: string;
}

type Single = Record<string, unknown>;

const singles = new LoadCache<Single | null>();
const informations = new LoadCache<InformationEntry[]>();

/**
 * A single type's answer: 404 (no published entry yet) and `data: null` both mean "no text";
 * other failures throw (the panel then says the text could not be loaded).
 */
function fetchSingle(
    endpoint: string,
    language: Language
): Promise<Single | null> {
    return singles.get(`${endpoint}|${language}`, async () => {
        try {
            const answer = await cmsGet<{ data?: Single | null }>(endpoint, [
                ["locale", language],
            ]);
            return answer.data ?? null;
        } catch (error) {
            // Not `instanceof`: an Error subclass compiled for old browsers loses its prototype.
            if ((error as Partial<CmsError>).status === 404) return null;
            throw error;
        }
    });
}

const text = (value: unknown): string | undefined =>
    typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;

/** The help text of one view in one language. */
export async function loadHelpText(
    dataset: Dataset,
    view: View,
    language: Language
): Promise<HelpText> {
    const source = helpSourceFor(dataset, view);
    const [amr, info] = await Promise.all([
        source.tooltip ? fetchSingle("amr-page", language) : null,
        source.information
            ? fetchSingle(source.information.endpoint, language)
            : null,
    ]);
    return {
        lead: source.tooltip ? text(amr?.[source.tooltip]) : undefined,
        title: source.information ? text(info?.title) : undefined,
        body: source.information
            ? text(info?.[source.information.bodyField])
            : undefined,
    };
}

/** All `informations` entries of a language (about ten rows, one request, cached). */
export function loadInformations(
    language: Language
): Promise<InformationEntry[]> {
    return informations.get(language, () =>
        cmsGetList<InformationEntry>("informations", [
            ["locale", language],
            ...fieldParams(["title", "content"]),
            ["pagination[pageSize]", "100"],
        ])
    );
}

/** The loaded entries, synchronously, or undefined. */
export const peekInformations = (
    language: Language
): InformationEntry[] | undefined => informations.peek(language);

/** For tests. */
export function clearHelpCaches(): void {
    singles.clear();
    informations.clear();
}
