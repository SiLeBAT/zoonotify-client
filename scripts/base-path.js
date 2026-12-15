/**
 * Serving the app below the site root (ADR 0011): QA shows the new frontend at
 * /new/ beside the current one at /, on the same host and CMS.
 *
 * The path comes from the APP_BASE_PATH environment variable, read by both
 * webpack (bundle URLs, router basename, translation and asset URLs) and the
 * cp:all scripts (index.html, the directory's .htaccess). Unset means the
 * site root, which is what every build was before this existed.
 *
 * Pure rules only; the I/O lives in webpack.config.js and copy-base-path.js.
 */

/** Lower-case path segments, each followed by a slash: "/", "/new/", "/a/b/". */
const BASE_PATH_PATTERN = /^\/(?:[a-z0-9][a-z0-9-]*\/)*$/;

/**
 * Normalises APP_BASE_PATH to a path with leading and trailing slash. Unset or
 * empty is the site root. Anything else that is not plain path segments
 * throws: the value ends up inside HTML attributes, a regex-free .htaccess and
 * the router, and a typo would otherwise ship a blank page.
 */
function resolveBasePath(raw) {
    if (raw === undefined || raw.trim() === "") return "/";
    const value = raw.trim();
    const normalised = `/${value.replace(/^\/+|\/+$/g, "")}/`.replace(
        /^\/\/$/,
        "/"
    );
    if (!BASE_PATH_PATTERN.test(normalised)) {
        throw new Error(
            `base-path: APP_BASE_PATH ${JSON.stringify(raw)} is not a path ` +
                'like "/new/" (lower-case letters, digits and dashes).'
        );
    }
    return normalised;
}

/**
 * index.html refers to the bundle and its stylesheet relatively, which
 * resolves against the page URL: /new (no slash) would load the root app's
 * bundle, and a two-level route would load nothing. Pins them to the base path.
 * Absolute URLs (og:image, canonical) are left alone.
 */
function withBasePath(html, basePath) {
    return html.replace(
        /(\s(?:src|href)=")(?:\.\/)?((?:assets\/|main\.bundle\.js)[^"]*")/g,
        `$1${basePath}$2`
    );
}

/**
 * The .htaccess for a build served below the root. The docroot's own
 * .htaccess (not in this repository) sends every path that is not a file to
 * the root app's index.html. Declaring the rewrite engine here stops those
 * rules applying in this directory, as public/assets/api-docs/.htaccess does.
 *
 * Never written for the root build: the docroot's .htaccess is foreign
 * content, and the deploy copies root-level files over what is there.
 */
function subdirectoryHtaccess(basePath) {
    if (basePath === "/") {
        throw new Error(
            "base-path: refusing to write an .htaccess for the site root; " +
                "it would replace the server's own."
        );
    }
    return [
        `# Written by scripts/copy-base-path.js for the build served at ${basePath} (ADR 0011).`,
        "# Stops the docroot's SPA fallback applying here and gives this app its own.",
        "RewriteEngine On",
        "RewriteRule ^$ index.html [L]",
        "RewriteCond %{REQUEST_FILENAME} !-f",
        "RewriteCond %{REQUEST_FILENAME} !-d",
        "RewriteRule ^ index.html [L]",
        "",
    ].join("\n");
}

module.exports = { resolveBasePath, withBasePath, subdirectoryHtaccess };
