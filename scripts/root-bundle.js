/**
 * Proof that a root build ships none of the new frontend (ADR 0012): the main
 * bundle's source map lists every module in it, so any file under src/new/
 * there means the current frontend imports the new one. Pure; the I/O lives
 * in check-root-bundle.js.
 */

const NEW_FRONTEND_SOURCE = /(^|\/)src\/new\//;

/** The new-frontend files listed in a webpack source map's `sources`. */
function newFrontendSources(sourceMap) {
    const { sources } = sourceMap;
    if (!Array.isArray(sources) || sources.length === 0) {
        throw new Error(
            "root-bundle: the source map lists no sources, so it proves nothing."
        );
    }
    return sources.filter((source) => NEW_FRONTEND_SOURCE.test(source));
}

module.exports = { newFrontendSources };
