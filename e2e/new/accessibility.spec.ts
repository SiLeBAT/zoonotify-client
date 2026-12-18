import { inBothLanguages } from "./support/languages";
import { test } from "./support/test";
import { expectNoAxeViolations } from "./support/a11y";
import { visit } from "./support/visit";

/**
 * axe on the placeholder, at both viewport projects (1280 and 360) and in
 * both languages. A page that shows data adds its own spec like this one,
 * after serving recordings (support/cms.ts).
 */
inBothLanguages("accessibility", (language) => {
    test("@smoke the placeholder has no WCAG 2.1 AA violations", async ({
        page,
    }) => {
        await visit(page, "", language);
        await expectNoAxeViolations(page);
    });

    test("the open phone menu has no WCAG 2.1 AA violations", async ({
        page,
        viewport,
    }) => {
        test.skip(!viewport || viewport.width >= 640, "phone layout only");
        await visit(page, "", language);
        await page
            .getByRole("button", { name: /Menü öffnen|Open menu/ })
            .click();
        await page.getByRole("dialog").waitFor();
        await expectNoAxeViolations(page);
    });
});
