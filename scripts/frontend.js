/**
 * Which frontend a build produces (ADR 0012): the current one, or the new
 * frontend in src/new/. Chosen by the APP_FRONTEND environment variable, read
 * by webpack (entry, DefinePlugin) and by cp:all (index.html meta tag, locale
 * copy). Unset means "current", which is what every build was before this.
 *
 * Pure rules only; the I/O lives in webpack.config.js and copy-frontend.js.
 */

const FRONTENDS = ["current", "new"];

/** "current" or "new". Anything else throws: a typo must not ship the wrong app. */
function resolveFrontend(raw) {
    if (raw === undefined || raw.trim() === "") return "current";
    const value = raw.trim();
    if (!FRONTENDS.includes(value)) {
        throw new Error(
            `frontend: APP_FRONTEND ${JSON.stringify(raw)} is not one of ` +
                `${FRONTENDS.join(" | ")}.`
        );
    }
    return value;
}

/** The webpack entry for a frontend. */
function entryFor(frontend) {
    return frontend === "new" ? "./src/new/main.tsx" : "./src/app/App.tsx";
}

const META_TAG = '<meta name="zn-frontend" content="new" />';

/**
 * Marks index.html as the new frontend's, so a deploy check can tell /new/
 * from the root app's fallback page. Idempotent. Throws when it cannot anchor
 * the tag rather than ship an unmarked page.
 */
function withFrontendMeta(html) {
    if (html.includes('name="zn-frontend"')) return html;
    const anchored = html.replace(
        /(<meta charset="UTF-8"\s*\/?>)/,
        `$1\n        ${META_TAG}`
    );
    if (anchored === html) {
        throw new Error(
            "frontend: could not anchor the zn-frontend meta tag - no <meta charset> in index.html."
        );
    }
    return anchored;
}

module.exports = { resolveFrontend, entryFor, withFrontendMeta, META_TAG };
