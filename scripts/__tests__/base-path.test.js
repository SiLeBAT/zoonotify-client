const {
    resolveBasePath,
    withBasePath,
    subdirectoryHtaccess,
} = require("../base-path");

describe("resolveBasePath", () => {
    it.each([undefined, "", "  ", "/"])("treats %p as the site root", (raw) => {
        expect(resolveBasePath(raw)).toBe("/");
    });

    it.each([
        ["/new/", "/new/"],
        ["/new", "/new/"],
        ["new", "/new/"],
        ["new/", "/new/"],
        ["//new//", "/new/"],
        ["/preview/v2/", "/preview/v2/"],
    ])("normalises %p to %p", (raw, expected) => {
        expect(resolveBasePath(raw)).toBe(expected);
    });

    it.each(["/New/", "/new app/", '/new"/', "/../", "/new/../x/", "/-x/"])(
        "refuses %p",
        (raw) => {
            expect(() => resolveBasePath(raw)).toThrow(/APP_BASE_PATH/);
        }
    );
});

describe("withBasePath", () => {
    const html = [
        '<link rel="stylesheet" href="assets/styles.css" />',
        '<link rel="shortcut icon" href="./assets/favicon.ico" />',
        '<meta property="og:image" content="https://zoonotify.bfr.berlin/assets/og.png" />',
        '<link rel="canonical" href="https://zoonotify.bfr.berlin/" />',
        '<script src="main.bundle.js"></script>',
    ].join("\n");

    it("pins the bundle and assets to the base path", () => {
        const out = withBasePath(html, "/new/");
        expect(out).toContain('href="/new/assets/styles.css"');
        expect(out).toContain('href="/new/assets/favicon.ico"');
        expect(out).toContain('src="/new/main.bundle.js"');
    });

    it("pins them to the root for the root build", () => {
        const out = withBasePath(html, "/");
        expect(out).toContain('href="/assets/styles.css"');
        expect(out).toContain('src="/main.bundle.js"');
    });

    it("leaves absolute URLs alone", () => {
        const out = withBasePath(html, "/new/");
        expect(out).toContain(
            'content="https://zoonotify.bfr.berlin/assets/og.png"'
        );
        expect(out).toContain('href="https://zoonotify.bfr.berlin/"');
    });

    it("is idempotent", () => {
        const once = withBasePath(html, "/new/");
        expect(withBasePath(once, "/new/")).toBe(once);
    });

    it("covers every relative reference in the real index.html", () => {
        const fs = require("fs");
        const path = require("path");
        const real = fs.readFileSync(
            path.resolve(__dirname, "../../src/index.html"),
            "utf8"
        );
        const out = withBasePath(real, "/new/");
        // Any src/href left that is neither absolute nor a fragment would
        // resolve against the page URL and miss the base path.
        const relative = [...out.matchAll(/\s(?:src|href)="([^"]*)"/g)]
            .map(([, url]) => url)
            .filter((url) => !/^(?:[a-z]+:|\/|#)/i.test(url));
        expect(relative).toEqual([]);
        expect(out).toContain('src="/new/main.bundle.js"');
    });
});

describe("subdirectoryHtaccess", () => {
    it("gives the directory its own SPA fallback", () => {
        const htaccess = subdirectoryHtaccess("/new/");
        expect(htaccess).toMatch(/^RewriteEngine On$/m);
        expect(htaccess).toMatch(/^RewriteRule \^ index\.html \[L\]$/m);
    });

    it("refuses the site root, whose .htaccess belongs to the server", () => {
        expect(() => subdirectoryHtaccess("/")).toThrow(/site root/);
    });
});
