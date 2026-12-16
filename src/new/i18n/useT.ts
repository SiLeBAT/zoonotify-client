import { useTranslation } from "react-i18next";
import { NEW_NAMESPACES } from "./namespaces";

type Namespace = (typeof NEW_NAMESPACES)[number];

/**
 * react-i18next's `t` for one new-frontend namespace, typed to return a plain
 * string (the library's own return type is too wide for props such as
 * aria-label). Use this instead of useTranslation in src/new/.
 */
export function useT(ns: Namespace): {
    t: (key: string) => string;
    language: string;
    changeLanguage: (language: string) => void;
} {
    const { t, i18n } = useTranslation(ns);
    return {
        t: (key: string) => t(key) as string,
        language: i18n.language,
        changeLanguage: (language: string) => {
            i18n.changeLanguage(language);
        },
    };
}
