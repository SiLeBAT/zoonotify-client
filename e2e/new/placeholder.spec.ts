import layoutDe from "../../src/locales/de/new/Layout.json";
import layoutEn from "../../src/locales/en/new/Layout.json";
import seoDe from "../../src/locales/de/new/Seo.json";
import seoEn from "../../src/locales/en/new/Seo.json";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { expectNoHorizontalScroll } from "./support/a11y";
import { visit } from "./support/visit";

const TEXT = {
    de: { layout: layoutDe, seo: seoDe },
    en: { layout: layoutEn, seo: seoEn },
} as const;

inBothLanguages("placeholder", (language) => {
    const text = TEXT[language];

    test("@smoke the start page has its title, the header and the footer", async ({
        page,
    }) => {
        await visit(page, "", language);

        await expect(page).toHaveTitle(text.seo.home.title);
        await expect(
            page.getByRole("banner").getByRole("link", { name: /ZooNotify/ })
        ).toBeVisible();
        await expect(
            page
                .getByRole("contentinfo")
                .getByRole("link", { name: text.layout.footer.bfr })
        ).toBeVisible();
        await expectNoHorizontalScroll(page);
    });

    test("is identifiable as the new frontend", async ({ page }) => {
        await visit(page, "", language);

        await expect(page.locator('meta[name="zn-frontend"]')).toHaveAttribute(
            "content",
            "new"
        );
    });

    test("the footer is not fixed to the screen", async ({ page }) => {
        await visit(page, "", language);

        const position = await page
            .getByRole("contentinfo")
            .evaluate((el) => getComputedStyle(el).position);
        expect(position).not.toBe("fixed");
    });
});
