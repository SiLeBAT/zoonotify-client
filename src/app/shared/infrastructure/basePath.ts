/**
 * The path the app is served at: "/" normally, "/new/" for the new frontend on
 * QA (ADR 0011). webpack defines it from APP_BASE_PATH; tests run unbundled and
 * get the root.
 */
declare const appBasePath: string | undefined;

export const BASE_PATH: string =
    typeof appBasePath === "string" ? appBasePath : "/";

/** For BrowserRouter: React Router wants no trailing slash, and "" for the root. */
export const ROUTER_BASENAME = BASE_PATH.replace(/\/$/, "");

/** URL of a file under src/assets, as deployed. */
export const assetUrl = (file: string): string => `${BASE_PATH}assets/${file}`;
