/**
 * Which frontend this bundle is: "current", or "new" for the redesigned one in
 * src/new/ (ADR 0012). webpack defines it from APP_FRONTEND; tests run
 * unbundled and get "current". For the rare shared code that must know; the
 * two apps are otherwise separate entries.
 */
declare const appFrontend: string | undefined;

export type Frontend = "current" | "new";

export const APP_FRONTEND: Frontend =
    typeof appFrontend === "string" && appFrontend === "new"
        ? "new"
        : "current";
