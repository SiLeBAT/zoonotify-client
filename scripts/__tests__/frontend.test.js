const {
    resolveFrontend,
    entryFor,
    withFrontendMeta,
    META_TAG,
} = require("../frontend");

describe("resolveFrontend", () => {
    it.each([undefined, "", "  "])(
        "treats %p as the current frontend",
        (raw) => {
            expect(resolveFrontend(raw)).toBe("current");
        }
    );

    it.each(["new", "current"])("accepts %s", (value) => {
        expect(resolveFrontend(value)).toBe(value);
    });

    it.each(["New", "old", "true", "/new/"])("rejects %s", (value) => {
        expect(() => resolveFrontend(value)).toThrow(/APP_FRONTEND/);
    });
});

describe("entryFor", () => {
    it("picks each frontend's own entry", () => {
        expect(entryFor("current")).toBe("./src/app/App.tsx");
        expect(entryFor("new")).toBe("./src/new/main.tsx");
    });
});

describe("withFrontendMeta", () => {
    const html = '<head>\n<meta charset="UTF-8" />\n<title>x</title></head>';

    it("adds the marker once", () => {
        const once = withFrontendMeta(html);
        expect(once).toContain(META_TAG);
        expect(withFrontendMeta(once)).toBe(once);
    });

    it("refuses a page it cannot anchor in", () => {
        expect(() => withFrontendMeta("<head></head>")).toThrow(/anchor/);
    });
});
