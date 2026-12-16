/**
 * ADR 0013: the current-frontend code that src/new/ may import, as paths below
 * src/app/. Everything else under src/app/ (pages, views, layout components)
 * is off limits and can be deleted at the cutover. Extend only with
 * React-free helpers or shared infrastructure, and say why in the PR. A
 * trailing "/" allows a whole directory, anything else one module.
 */
const NEW_FRONTEND_IMPORT_LIST = [
    "shared/infrastructure/",
    "shared/model/",
    "shared/seo/",
    // Brand colours only (React-free), so the two themes cannot drift apart.
    "shared/style/Style-MainTheme",
];

/** Regex source matching an import of anything in src/app/ that is not on the list. */
const NOT_ON_IMPORT_LIST = `^(?!.*(?:^|/)app/(?:${NEW_FRONTEND_IMPORT_LIST.map(
    (entry) => (entry.endsWith("/") ? entry : `${entry}$`)
).join("|")}))(?:.*/)?app/`;

/**
 * no-restricted-syntax selectors for static imports, dynamic imports and
 * require() whose path matches `pattern`. (no-restricted-imports in ESLint 8
 * has no regex option, and its gitignore-style patterns cannot re-include a
 * file below an excluded directory.) esquery regexes cannot contain "/".
 */
function importsMatching(pattern, message) {
    const re = pattern.replace(/\//g, "\\x2f");
    return [
        `ImportDeclaration[source.value=/${re}/]`,
        `ExportNamedDeclaration[source.value=/${re}/]`,
        `ExportAllDeclaration[source.value=/${re}/]`,
        `ImportExpression[source.value=/${re}/]`,
        `CallExpression[callee.name="require"][arguments.0.value=/${re}/]`,
    ].map((selector) => ({ selector, message }));
}

module.exports = {
    root: true,
    parser: "@typescript-eslint/parser",
    plugins: [
        "@typescript-eslint",
        "eslint-comments",
        "jest",
        "promise",
        "unicorn",
    ],
    extends: [
        "airbnb-typescript",
        "plugin:@typescript-eslint/recommended",
        "plugin:eslint-comments/recommended",
        "plugin:jest/recommended",
        "plugin:promise/recommended",
        "plugin:import/recommended",
        "plugin:jsx-a11y/recommended",
        "prettier",
    ],
    parserOptions: {
        project: "./tsconfig.eslint.json",
    },
    env: {
        node: true,
        browser: true,
        jest: true,
    },
    overrides: [
        {
            // ADR 0012: the current frontend never imports the new one.
            files: ["src/app/**/*", "src/i18n.ts", "src/environment.tsx"],
            rules: {
                "no-restricted-syntax": [
                    "error",
                    ...importsMatching(
                        "(^|/)new(/|$)",
                        "The current frontend must not import the new frontend (src/new/); see ADR 0012."
                    ),
                ],
            },
        },
        {
            // ADR 0013: the new frontend imports current code only from the list.
            files: ["src/new/**/*"],
            rules: {
                "no-restricted-syntax": [
                    "error",
                    ...importsMatching(
                        NOT_ON_IMPORT_LIST,
                        "src/new/ may import current code only from NEW_FRONTEND_IMPORT_LIST in .eslintrc.js; see ADR 0013."
                    ),
                ],
            },
        },
        {
            files: ["**/*.test.js", "**/*.spec.js", "src/setupTests.js"], // Define file patterns here
            rules: {
                // Place test-specific rules here if needed
            },
        },
        {
            // Plain CommonJS build scripts (not part of the app bundle).
            // Return-type annotations are a TypeScript syntax that a .js file
            // cannot carry, so the rule is unsatisfiable rather than unmet.
            files: ["scripts/**/*.js"],
            rules: {
                "@typescript-eslint/explicit-function-return-type": "off",
            },
        },
    ],
    rules: {
        "no-prototype-builtins": "off",
        "import/prefer-default-export": "off",
        "import/no-default-export": "error",
        "react/destructuring-assignment": "off",
        "react/jsx-filename-extension": "off",
        "@typescript-eslint/no-var-requires": "off",
        "no-use-before-define": [
            "error",
            { functions: false, classes: true, variables: true },
        ],
        "@typescript-eslint/explicit-function-return-type": [
            "error",
            { allowExpressions: true, allowTypedFunctionExpressions: true },
        ],
        "@typescript-eslint/no-use-before-define": [
            "error",
            {
                functions: false,
                classes: true,
                variables: true,
                typedefs: true,
            },
        ],
        "unicorn/prevent-abbreviations": "off",
        "import/no-extraneous-dependencies": [
            "error",
            { devDependencies: true },
        ],
        "unicorn/no-reduce": "off",
        "@typescript-eslint/no-explicit-any": 2,
        "unicorn/filename-case": "off",
        "unicorn/no-null": "off",
        // Focusing a modal's primary action is the WAI-ARIA dialog pattern;
        // the rule still guards raw DOM elements.
        "jsx-a11y/no-autofocus": ["error", { ignoreNonDOM: true }],
    },
};
