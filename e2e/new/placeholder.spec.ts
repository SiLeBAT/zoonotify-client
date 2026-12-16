import layoutDe from "../../src/locales/de/new/Layout.json";
import layoutEn from "../../src/locales/en/new/Layout.json";
import placeholderDe from "../../src/locales/de/new/Placeholder.json";
import placeholderEn from "../../src/locales/en/new/Placeholder.json";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { expectNoHorizontalScroll } from "./support/a11y";
import { visit } from "./support/visit";

const TEXT = {
    de: { layout: layoutDe, placeholder: placeholderDe },
    en: { layout: layoutEn, placeholder: placeholderEn },
} as const;

inBothLanguages("placeholder", (language) => {
    const text = TEXT[language];

    test("@smoke shows the 'being built' page, header and footer", async ({
        page,
    }) => {
        await visit(page, "", language);

        await expect(page).toHaveTitle(text.placeholder.documentTitle);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            text.placeholder.title
        );
        await expect(
            page.getByRole("banner").getByRole("link", { name: /ZooNotify/ })
        ).toBeVisible();
        await expect(
            page.getByRole("contentinfo").getByRole("link")
        ).toHaveText(text.layout.footer.bfr);
        await expectNoHorizontalScroll(page);
    });

    test("@smoke every path below the base shows the placeholder", async ({
        page,
    }) => {
        await visit(page, "prevalence", language);

        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            text.placeholder.title
        );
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
