/**
 * Fits public/ to the frontend being built (APP_FRONTEND, ADR 0012):
 *
 *   public/index.html           - new only: <meta name="zn-frontend" content="new">
 *   public/locales/{de,en}/new  - new only: the new frontend's translations
 *
 * A "current" build writes nothing and removes nothing, so root builds are
 * byte-for-byte what they were. Runs in cp:all after cp:html. The rules live
 * in frontend.js.
 */
const fs = require("fs");
const path = require("path");
const { resolveFrontend, withFrontendMeta } = require("./frontend");

const ROOT = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT, "public");
const INDEX_HTML = path.join(PUBLIC_DIR, "index.html");
const LANGUAGES = ["de", "en"];

function main() {
    const frontend = resolveFrontend(process.env.APP_FRONTEND);
    if (frontend !== "new") {
        console.log("copy-frontend: frontend=current (nothing to do)");
        return;
    }

    let html;
    try {
        html = fs.readFileSync(INDEX_HTML, "utf8");
    } catch (err) {
        if (err.code !== "ENOENT") throw err;
        throw new Error(
            `copy-frontend: ${INDEX_HTML} not found. This script must run after 'cp:html'.`
        );
    }
    fs.writeFileSync(INDEX_HTML, withFrontendMeta(html));

    let files = 0;
    for (const language of LANGUAGES) {
        const from = path.join(ROOT, "src", "locales", language, "new");
        const to = path.join(PUBLIC_DIR, "locales", language, "new");
        fs.mkdirSync(to, { recursive: true });
        for (const file of fs.readdirSync(from)) {
            fs.copyFileSync(path.join(from, file), path.join(to, file));
            files += 1;
        }
    }
    console.log(`copy-frontend: frontend=new locales=${files} files`);
}

main();
