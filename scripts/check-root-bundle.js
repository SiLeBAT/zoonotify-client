/**
 * CI check for the root build: fails if any source map in public/ lists a file
 * of the new frontend (ADR 0012). Every *.map is scanned, so a chunk added
 * later is covered too. Usage: node scripts/check-root-bundle.js [dir-or-map]
 */
const fs = require("fs");
const path = require("path");
const { newFrontendSources } = require("./root-bundle");

/** Every .map file at or below `target` (which may itself be a map file). */
function mapFiles(target) {
    if (fs.statSync(target).isFile()) return [target];
    return fs.readdirSync(target, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(target, entry.name);
        if (entry.isDirectory()) return mapFiles(full);
        return entry.name.endsWith(".map") ? [full] : [];
    });
}

const target = path.resolve(
    process.argv[2] ?? path.join(__dirname, "..", "public")
);
const maps = mapFiles(target);
if (maps.length === 0) {
    console.error(
        `check-root-bundle: no source maps under ${target}; was it built?`
    );
    process.exit(1);
}

let failed = false;
for (const map of maps) {
    const leaked = newFrontendSources(JSON.parse(fs.readFileSync(map, "utf8")));
    if (leaked.length > 0) {
        failed = true;
        console.error(
            `check-root-bundle: ${leaked.length} new-frontend file(s) in ${map}:\n` +
                leaked.map((source) => `  ${source}`).join("\n")
        );
    }
}
if (failed) process.exit(1);
console.log(
    `check-root-bundle: no new-frontend source in ${maps.length} source map(s)`
);
