/**
 * Fits public/ to the path it is served at (APP_BASE_PATH, ADR 0011):
 *
 *   public/index.html  - bundle and asset URLs pinned to the base path
 *   public/.htaccess   - only below the root: this directory's SPA fallback
 *
 * Runs in cp:all after cp:html. The rules live in base-path.js.
 */
const fs = require("fs");
const path = require("path");
const {
    resolveBasePath,
    withBasePath,
    subdirectoryHtaccess,
} = require("./base-path");

const PUBLIC_DIR = path.resolve(__dirname, "..", "public");
const INDEX_HTML = path.join(PUBLIC_DIR, "index.html");
const HTACCESS = path.join(PUBLIC_DIR, ".htaccess");

function main() {
    const basePath = resolveBasePath(process.env.APP_BASE_PATH);

    let html;
    try {
        html = fs.readFileSync(INDEX_HTML, "utf8");
    } catch (err) {
        if (err.code !== "ENOENT") throw err;
        throw new Error(
            `copy-base-path: ${INDEX_HTML} not found. This script must run after 'cp:html'.`
        );
    }
    fs.writeFileSync(INDEX_HTML, withBasePath(html, basePath));

    if (basePath === "/") {
        // A stale one from an earlier /new/ build in the same checkout would
        // otherwise be deployed over the server's own.
        fs.rmSync(HTACCESS, { force: true });
    } else {
        fs.writeFileSync(HTACCESS, subdirectoryHtaccess(basePath));
    }

    console.log(`copy-base-path: base=${basePath}`);
}

main();
