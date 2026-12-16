/**
 * CI check for the root build: fails if main.bundle.js.map lists any file of
 * the new frontend (ADR 0012). Usage: node scripts/check-root-bundle.js [map]
 */
const fs = require("fs");
const path = require("path");
const { newFrontendSources } = require("./root-bundle");

const mapFile = path.resolve(
    process.argv[2] ??
        path.join(__dirname, "..", "public", "main.bundle.js.map")
);
const leaked = newFrontendSources(JSON.parse(fs.readFileSync(mapFile, "utf8")));

if (leaked.length > 0) {
    console.error(
        `check-root-bundle: ${leaked.length} new-frontend file(s) in ${mapFile}:\n` +
            leaked.map((source) => `  ${source}`).join("\n")
    );
    process.exit(1);
}
console.log(`check-root-bundle: no new-frontend source in ${mapFile}`);
