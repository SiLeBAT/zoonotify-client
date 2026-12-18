import { expect, Page } from "@playwright/test";

export const LANGUAGES = ["de", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

/** The shell is up: the header's home link is there and <html lang> is the language asked for. */
export async function waitForShell(
    page: Page,
    language: Language
): Promise<void> {
    await expect(
        page.getByRole("banner").getByRole("link", { name: /ZooNotify/ })
    ).toBeVisible({ timeout: 30_000 });
    await expect(page.locator("html")).toHaveAttribute("lang", language);
}

/**
 * Opens a page of the new frontend and waits for its shell. THE way specs
 * navigate.
 *
 * `path` is relative to the app's base: "" is the home page, "prevalence?x=1"
 * a page with a query. A leading slash or a full URL throws, because it would
 * leave /new/ on QA and test the current frontend there. The language goes in
 * as `?lang=`, like a shared link.
 */
export async function visit(
    page: Page,
    path: string,
    language: Language = "de"
): Promise<void> {
    if (path.startsWith("/") || /^[a-z][a-z0-9+.-]*:/i.test(path)) {
        throw new Error(
            `visit: use a path relative to the app's base ("" or "prevalence"), not ${JSON.stringify(
                path
            )}.`
        );
    }
    // A `#hash` stays last: the language goes into the query before it.
    const hashAt = path.indexOf("#");
    const [target, hash] =
        hashAt === -1
            ? [path, ""]
            : [path.slice(0, hashAt), path.slice(hashAt)];
    const separator = target.includes("?") ? "&" : "?";
    await page.goto(`${target}${separator}lang=${language}${hash}`);
    await waitForShell(page, language);
}
