import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import HttpApi from "i18next-http-backend";
import { LANG_PARAM, LEGACY_LANG_PARAM } from "../../app/shared/seo/seo.model";
import { BASE_PATH } from "../../app/shared/infrastructure/basePath";
import { reportMissingKey } from "./missingKey";
import { LANGUAGES, NEW_NAMESPACES } from "./namespaces";

const DEFAULT_LANGUAGE = "de";

/**
 * Same detection order as the current frontend (src/i18n.ts): `?lang=`, the
 * legacy `?locale=`, the shared `i18nextLng` in localStorage, then German. The
 * German default is a detector rather than i18next's `fallbackLng` so that a
 * key missing from English is reported instead of silently shown in German.
 */
const languageDetector = new LanguageDetector();
languageDetector.addDetector({
    name: "legacyLocaleQuerystring",
    lookup: () =>
        new URLSearchParams(window.location.search).get(LEGACY_LANG_PARAM) ??
        undefined,
});
languageDetector.addDetector({
    name: "defaultLanguage",
    lookup: () => DEFAULT_LANGUAGE,
});

i18n.use(HttpApi)
    .use(languageDetector)
    .use(initReactI18next)
    .init({
        ns: [...NEW_NAMESPACES],
        defaultNS: "new/Layout",
        debug: false,
        // The backend's default would ignore the base path (ADR 0011).
        backend: { loadPath: `${BASE_PATH}locales/{{lng}}/{{ns}}.json` },
        detection: {
            order: [
                "querystring",
                "legacyLocaleQuerystring",
                "localStorage",
                "defaultLanguage",
            ],
            lookupQuerystring: LANG_PARAM,
            lookupLocalStorage: "i18nextLng",
        },
        fallbackLng: false,
        whitelist: [...LANGUAGES],
        parseMissingKeyHandler: reportMissingKey,
        interpolation: { escapeValue: false },
    });

export { i18n };
