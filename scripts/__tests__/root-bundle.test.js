const { newFrontendSources } = require("../root-bundle");

describe("newFrontendSources", () => {
    it("finds nothing in a root bundle", () => {
        const sources = [
            "webpack://zoonotify-client/./src/app/App.tsx",
            "webpack://zoonotify-client/./src/i18n.ts",
            "webpack://zoonotify-client/./node_modules/react/index.js",
            "webpack://zoonotify-client/./node_modules/pkg/renew/x.js",
        ];
        expect(newFrontendSources({ sources })).toEqual([]);
    });

    it("lists every file under src/new/", () => {
        const sources = [
            "webpack://zoonotify-client/./src/app/App.tsx",
            "webpack://zoonotify-client/./src/new/main.tsx",
            "webpack://zoonotify-client/./src/new/layout/Header.tsx",
        ];
        expect(newFrontendSources({ sources })).toEqual(sources.slice(1));
    });

    it("refuses an empty map rather than pass vacuously", () => {
        expect(() => newFrontendSources({ sources: [] })).toThrow(
            /proves nothing/
        );
    });
});
