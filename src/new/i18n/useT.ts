import { useTranslation } from "react-i18next";
import { NEW_NAMESPACES } from "./namespaces";

type Namespace = (typeof NEW_NAMESPACES)[number];

/** Values for `{{name}}` placeholders; `count` also picks the `_plural` form. */
export type TOptions = Record<string, string | number>;

/**
 * react-i18next's `t` for one new-frontend namespace, typed to return a plain
 * string (the library's own return type is too wide for props such as
 * aria-label). Use this instead of useTranslation in src/new/.
 */
export function useT(ns: Namespace): {
    t: (key: string, options?: TOptions) => string;
    language: string;
    changeLanguage: (language: string) => void;
} {
    const { t, i18n } = useTranslation(ns);
    return {
        t: (key: string, options?: TOptions) =>
            (options ? t(key, options) : t(key)) as string,
        language: i18n.language,
        changeLanguage: (language: string) => {
            i18n.changeLanguage(language);
        },
    };
}
