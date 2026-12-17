import { useEffect, useState } from "react";

/**
 * Runs `load` for the active language. `settled` is false until the answer for
 * THIS language is in (so a language switch shows "loading", not stale text);
 * `value` is undefined when the load had nothing.
 */
export function useLoaded<T>(
    load: (language: string) => Promise<T | undefined>,
    language: string
): { settled: boolean; value: T | undefined } {
    const [loaded, setLoaded] = useState<{
        language: string;
        value: T | undefined;
    }>();

    useEffect(() => {
        let active = true;
        load(language)
            .then((value) => {
                if (active) setLoaded({ language, value });
                return undefined;
            })
            .catch(() => {
                if (active) setLoaded({ language, value: undefined });
            });
        return () => {
            active = false;
        };
    }, [load, language]);

    const settled = loaded?.language === language;
    return { settled, value: settled ? loaded?.value : undefined };
}
