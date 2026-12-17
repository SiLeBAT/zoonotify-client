import { useEffect, useState } from "react";
import { Language } from "../urlState";
import { findInformation, InfoSubject } from "./helpSources";
import { loadInformations, peekInformations } from "./loadHelp";

/**
 * The CMS text for a filter's "i", or undefined while loading, when the CMS has none, and when
 * the request failed (no match means no "i"; an outage is announced by the shell, not here).
 */
export function useInformation(
    subject: InfoSubject,
    language: Language
): string | undefined {
    const [entries, setEntries] = useState(() => peekInformations(language));
    useEffect(() => {
        let current = true;
        setEntries(peekInformations(language));
        loadInformations(language)
            .then((list) => current && setEntries(list))
            .catch(() => current && setEntries([]));
        return () => {
            current = false;
        };
    }, [language]);
    return entries ? findInformation(entries, subject, language) : undefined;
}
