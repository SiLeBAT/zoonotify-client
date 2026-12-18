/**
 * Namespaces of the new frontend, loaded from locales/{lng}/new/{name}.json
 * (source: src/locales/{de,en}/new/, copied into the build only for
 * APP_FRONTEND=new). One file per area. Add a name here, create the file in
 * BOTH languages; the key-parity test holds the pair together.
 */
export const LANGUAGES = ["de", "en"] as const;

export const NEW_NAMESPACES = [
    "new/Layout",
    "new/Markdown",
    "new/ContentPages",
    "new/NotFound",
    "new/Placeholder",
    "new/Seo",
    "new/Explorer",
    "new/Help",
    "new/Methodology",
    "new/Home",
    "new/LinkFinder",
    "new/LinkPages",
    "new/Evaluations",
] as const;
