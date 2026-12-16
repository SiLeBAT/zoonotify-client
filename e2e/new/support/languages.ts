import { Language, LANGUAGES } from "./visit";
import { test } from "./test";

/**
 * Runs `define` once per language, each in its own describe block, so every
 * spec covers ?lang=de and ?lang=en as the definition of done asks:
 *
 *   inBothLanguages("home", (language) => {
 *       test("shows it", async ({ page }) => { await visit(page, "", language); });
 *   });
 */
export function inBothLanguages(
    title: string,
    define: (language: Language) => void
): void {
    for (const language of LANGUAGES) {
        test.describe(`${title} [${language}]`, () => define(language));
    }
}
