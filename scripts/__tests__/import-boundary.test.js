const { ESLint } = require("eslint");
const path = require("path");

/**
 * ADR 0012/0013: current-frontend code cannot import the new frontend, and
 * src/new/ imports current code only from the import list in .eslintrc.js.
 * Runs the real rules from .eslintrc.js on snippets, without the type-aware
 * parser setup (the boundary rules are plain no-restricted-syntax selectors).
 */
const CLIENT_ROOT = path.resolve(__dirname, "../..");
const config = require("../../.eslintrc");

const boundaryOverrides = config.overrides.filter(
    (override) => override.rules?.["no-restricted-syntax"]
);

const eslint = new ESLint({
    cwd: CLIENT_ROOT,
    useEslintrc: false,
    overrideConfig: {
        root: true,
        parser: "@typescript-eslint/parser",
        parserOptions: { ecmaVersion: 2020, sourceType: "module" },
        overrides: boundaryOverrides,
    },
});

async function violations(file, code) {
    const [result] = await eslint.lintText(code, {
        filePath: path.join(CLIENT_ROOT, file),
    });
    return result.messages
        .filter((m) => m.ruleId === "no-restricted-syntax")
        .map((m) => m.message);
}

describe("import boundary", () => {
    it("is configured", () => {
        expect(boundaryOverrides.length).toBeGreaterThan(0);
    });

    it.each([
        ["src/app/App.tsx", 'import "../new/main";'],
        [
            "src/app/welcome/pages/x.ts",
            'import { a } from "../../../new/pages";',
        ],
        ["src/i18n.ts", 'import { a } from "./new/i18n/i18n";'],
    ])("keeps %s from importing the new frontend", async (file, code) => {
        expect(await violations(file, code)).not.toEqual([]);
    });

    it.each([
        'import { a } from "../../app/shared/infrastructure/basePath";',
        'import { a } from "../../app/shared/model/Api_Filter.model";',
        'import { a } from "../../app/shared/seo/seo.model";',
        'import { a } from "../../app/shared/style/Style-MainTheme";',
        'import { a } from "../layout/Header";',
        'import { a } from "react";',
    ])("lets src/new/ import %s", async (code) => {
        expect(await violations("src/new/x/y.ts", code)).toEqual([]);
    });

    it.each([
        'import { a } from "../../app/prevalence/components/X";',
        'import { a } from "../../app/shared/layout/Main-Layout.component";',
        'import { a } from "../../app/shared/components/loading_process/LoadingProcess.component";',
    ])("keeps src/new/ from importing %s", async (code) => {
        expect(await violations("src/new/x/y.ts", code)).not.toEqual([]);
    });

    it.each([
        'import { a } from "../../i18n";',
        'import { a } from "../../environment";',
        'import { a } from "../../locales/de/Header.json";',
        'import { a } from "../../app/shared/infrastructure/../../pages/Foo";',
        'import { a } from "../../app/shared/seo/../../x";',
        'import { a } from "../../../outside";',
        'import { a } from "./z/../../../../app/x";',
        'import { a } from "app/prevalence/x";',
        'import { a } from "i18n";',
        'import { a } from "environment";',
    ])("keeps src/new/ from importing %s", async (code) => {
        expect(await violations("src/new/x/y.ts", code)).not.toEqual([]);
    });

    it("counts folder depth: ../i18n is outside from src/new/, inside from src/new/x/", async () => {
        expect(
            await violations("src/new/App.tsx", 'import "../i18n";')
        ).not.toEqual([]);
        expect(
            await violations("src/new/App.tsx", 'import "./i18n/i18n";')
        ).toEqual([]);
        expect(
            await violations("src/new/x/y.ts", 'import "../i18n/i18n";')
        ).toEqual([]);
        expect(
            await violations(
                "src/new/a/b/c.ts",
                'import "../../../app/shared/seo/seo.model";'
            )
        ).toEqual([]);
        expect(
            await violations(
                "src/new/a/b/c.ts",
                'import "../../../../app/shared/seo/seo.model";'
            )
        ).not.toEqual([]);
    });

    it("lets src/new/ tests read its own locale files", async () => {
        expect(
            await violations(
                "src/new/a/__tests__/c.test.ts",
                'import l from "../../../locales/de/new/Layout.json";'
            )
        ).toEqual([]);
    });

    it("lints every folder depth that exists in src/new/", () => {
        const fs = require("fs");
        const deepest = (dir, depth) =>
            Math.max(
                depth,
                ...fs
                    .readdirSync(dir, { withFileTypes: true })
                    .filter((e) => e.isDirectory())
                    .map((e) => deepest(path.join(dir, e.name), depth + 1))
            );
        const levels = boundaryOverrides.filter((o) =>
            o.files[0].startsWith("src/new/")
        ).length;
        expect(deepest(path.join(CLIENT_ROOT, "src/new"), 0)).toBeLessThan(
            levels
        );
    });

    it("also catches require() and dynamic import()", async () => {
        expect(
            await violations(
                "src/app/x.ts",
                'const a = require("../new/main");'
            )
        ).not.toEqual([]);
        expect(
            await violations("src/app/x.ts", 'const a = import("../new/main");')
        ).not.toEqual([]);
        expect(
            await violations(
                "src/new/x.ts",
                'export * from "../app/prevalence/x";'
            )
        ).not.toEqual([]);
    });

    it("lets current code import current code", async () => {
        expect(
            await violations(
                "src/app/App.tsx",
                'import { a } from "./shared/layout/Main-Layout.component";'
            )
        ).toEqual([]);
    });
});
