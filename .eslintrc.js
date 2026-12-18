/**
 * ADR 0013: what src/new/ may import from outside src/new/, as paths below
 * src/. Everything else under src/ (current pages, views, layout components,
 * the current i18n init, environment) is off limits and can be deleted at the
 * cutover. Extend only with React-free helpers or shared infrastructure, and
 * say why in the PR. A trailing "/" allows a whole directory, anything else
 * one module. The new frontend's own locale files are listed for tests.
 */
const NEW_FRONTEND_IMPORT_LIST = [
    "app/shared/infrastructure/",
    "app/shared/model/",
    "app/shared/seo/",
    // Brand colours only (React-free), so the two themes cannot drift apart.
    "app/shared/style/Style-MainTheme",
    // The Link Finder core (pure; its React parts under components/ stay out).
    "app/link_finder",
    "locales/de/new/",
    "locales/en/new/",
];

/** Deepest folder level below src/new/ that is linted (checked by a test). */
const NEW_FRONTEND_MAX_DEPTH = 8;

/** Regex source: the start of an import path, then the list, with no ".." after it. */
const ALLOWED_TAIL = `(?:${NEW_FRONTEND_IMPORT_LIST.map((entry) =>
    entry.endsWith("/") ? entry : `${entry}$`
).join("|")})(?!.*\\.\\.)`;

/**
 * Import paths banned in src/new/ whatever the file's depth: a ".." after a
 * real segment (path traversal evades every prefix check), and baseUrl-style
 * bare paths into src/ that are not on the list (`i18n`, `environment`...).
 */
const NEW_FRONTEND_ANYWHERE_BANS = [
    "(?:^|/)(?!\\.\\.(?:/|$))[^/]+/\\.\\.(?:/|$)",
    `^(?!${ALLOWED_TAIL})(?:app|i18n|environment|locales|seo|assets)(?:/|$)`,
];

/**
 * For a file `depth` folders below src/new/, an import leaves src/new/ when it
 * starts with depth+1 "../". It is allowed only if exactly that many "../" are
 * followed by an entry on the list. (A regex cannot know the file's depth, so
 * there is one override per depth.)
 */
function leavingBan(depth) {
    const ups = `(?:\\.\\./){${depth + 1}}`;
    return `^(?!${ups}${ALLOWED_TAIL})${ups}`;
}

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
        // ADR 0013: the new frontend imports current code only from the list.
        // One override per folder depth, see leavingBan.
        ...Array.from({ length: NEW_FRONTEND_MAX_DEPTH + 1 }, (_, depth) => ({
            files: [`src/new/${"*/".repeat(depth)}*`],
            rules: {
                "no-restricted-syntax": [
                    "error",
                    ...[
                        leavingBan(depth),
                        ...NEW_FRONTEND_ANYWHERE_BANS,
                    ].flatMap((pattern) =>
                        importsMatching(
                            pattern,
                            "src/new/ may import outside itself only from NEW_FRONTEND_IMPORT_LIST in .eslintrc.js, with no '..' after a folder name; see ADR 0013."
                        )
                    ),
                ],
            },
        })),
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
