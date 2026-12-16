import layoutDe from "../../src/locales/de/new/Layout.json";
import layoutEn from "../../src/locales/en/new/Layout.json";
import notFoundDe from "../../src/locales/de/new/NotFound.json";
import notFoundEn from "../../src/locales/en/new/NotFound.json";
import seoDe from "../../src/locales/de/new/Seo.json";
import seoEn from "../../src/locales/en/new/Seo.json";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { recorded } from "./support/cms";
import {
    expectNoAxeViolations,
    expectNoHorizontalScroll,
} from "./support/a11y";
import { tabTo } from "./support/keyboard";
import { visit } from "./support/visit";

const TEXT = {
    de: { layout: layoutDe, notFound: notFoundDe, seo: seoDe },
    en: { layout: layoutEn, notFound: notFoundEn, seo: seoEn },
} as const;

inBothLanguages("shell", (language) => {
    const text = TEXT[language];
    const footer = text.layout.footer;

    test.describe("footer", () => {
        test("@smoke shows the software date and the links", async ({
            page,
        }) => {
            await visit(page, "", language);
            const bar = page.getByRole("contentinfo");

            await expect(bar).toContainText(
                new RegExp(`${footer.lastUpdate} \\d{2}\\.\\d{2}\\.\\d{4}`)
            );
            for (const name of [footer.links, footer.dataProtection]) {
                await expect(bar.getByRole("link", { name })).toBeVisible();
            }
            await expect(bar).toContainText(footer.submitProblem);
            await expectNoHorizontalScroll(page);
        });

        test("external links open a new tab and say so", async ({ page }) => {
            await visit(page, "", language);
            const bar = page.getByRole("contentinfo");

            for (const label of [footer.bfr, footer.foodrisk]) {
                const link = bar.getByRole("link", { name: label });
                await expect(link).toHaveAttribute("target", "_blank");
                await expect(link).toHaveAttribute("rel", /noopener/);
                await expect(link).toHaveAccessibleName(
                    new RegExp(`\\(${footer.newTab}\\)`)
                );
            }
        });

        test("External links and Data protection lead to the current frontend at /", async ({
            page,
        }) => {
            await visit(page, "", language);
            const bar = page.getByRole("contentinfo");

            await expect(
                bar.getByRole("link", { name: footer.links })
            ).toHaveAttribute("href", `/links?lang=${language}`);
            await expect(
                bar.getByRole("link", { name: footer.dataProtection })
            ).toHaveAttribute(
                "href",
                `/dataProtectionDeclaration?lang=${language}`
            );
        });

        test("the versions show on keyboard focus", async ({ page, cms }) => {
            await cms.serve([
                {
                    ...recorded("/api/configuration", "configuration"),
                    headers: { "cms-version": "5.4.3", "cms-commit": "" },
                },
            ]);
            await visit(page, "", language);
            const date = page.getByText(footer.lastUpdate);

            await tabTo(page, date);

            const tooltip = page.getByRole("tooltip");
            await expect(tooltip).toContainText(footer.client);
            await expect(tooltip).toContainText(footer.server);
            await expect(tooltip).toContainText("5.4.3");
            await expect(date).toHaveAccessibleDescription(/5\.4\.3/);
            await page.keyboard.press("Escape");
            await expect(tooltip).toBeHidden();
        });

        test("Submit a problem mails the support address", async ({ page }) => {
            await visit(page, "", language);

            await expect(
                page.getByRole("link", { name: footer.submitProblem })
            ).toHaveAttribute(
                "href",
                "mailto:support@example.org?subject=ZooNotify-Problem"
            );
        });

        test("Submit a problem is disabled, with the reason, without an address", async ({
            page,
            cms,
        }) => {
            await cms.serve([
                { path: "/api/configuration", body: { data: {}, meta: {} } },
            ]);
            await visit(page, "", language);

            await expect(
                page.getByRole("link", { name: footer.submitProblem })
            ).toHaveCount(0);
            const control = page.getByRole("button", {
                name: footer.submitProblem,
            });
            await expect(control).toHaveAttribute("aria-disabled", "true");
            await expect(control).toHaveAccessibleDescription(
                footer.supportUnavailable
            );
            await expect(
                page.getByText(footer.supportUnavailable)
            ).toBeVisible();
            // Reachable by keyboard, so a screen-reader user finds the reason.
            await expectNoAxeViolations(page);
            await tabTo(page, control);
        });

        test("has no axe violations", async ({ page }) => {
            await visit(page, "", language);
            await expectNoAxeViolations(page);
        });
    });

    test.describe("outage notice", () => {
        test("appears under the header when the CMS answer fails", async ({
            page,
            cms,
        }) => {
            await cms.serve([
                { path: "/api/configuration", status: 503, body: {} },
            ]);
            await visit(page, "", language);

            const notice = page.getByRole("alert").filter({
                hasText: text.layout.outage,
            });
            await expect(notice).toBeVisible();
            const header = await page.getByRole("banner").boundingBox();
            const alert = await notice.boundingBox();
            expect(alert?.y).toBeGreaterThanOrEqual(
                (header?.y ?? 0) + (header?.height ?? 0) - 1
            );
            await expectNoAxeViolations(page);
            await expectNoHorizontalScroll(page);
        });

        test("is absent while the CMS answers", async ({ page }) => {
            await visit(page, "", language);
            await expect(page.getByText(text.layout.outage)).toHaveCount(0);
        });
    });

    test.describe("404", () => {
        test("@smoke an unknown route shows the 404 page with a way home", async ({
            page,
        }) => {
            await visit(page, "no-such-page?x=1", language);

            await expect(page.getByRole("heading", { level: 1 })).toHaveText(
                text.notFound.title
            );
            await expect(page).toHaveTitle(
                `${text.seo.notFound.title} — ZooNotify`
            );
            await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
                "content",
                /noindex/
            );
            await expectNoAxeViolations(page);
            await expectNoHorizontalScroll(page);

            await page
                .getByRole("main")
                .getByRole("link", { name: text.notFound.home })
                .click();
            await expect(page).toHaveURL(/lang=/);
            expect(new URL(page.url()).pathname).not.toContain("no-such-page");
            await expect(
                page.getByRole("heading", { level: 1 })
            ).not.toHaveText(text.notFound.title);
        });

        test("a canonical URL is not offered for it", async ({ page }) => {
            await visit(page, "no-such-page", language);
            await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
        });
    });

    test.describe("SEO of a known route", () => {
        test("@smoke title, description, canonical, alternates and og:url include the base path", async ({
            page,
        }) => {
            await visit(page, "?filter=a", language);
            const base = new URL(page.url());
            // Everything up to and including the app's base path ("/" or "/new/").
            const root = `${base.origin}${base.pathname}`;

            await expect(page).toHaveTitle(text.seo.home.title);
            await expect(
                page.locator('meta[name="description"]')
            ).toHaveAttribute("content", text.seo.home.description);
            const canonical = page.locator('link[rel="canonical"]');
            await expect(canonical).toHaveAttribute(
                "href",
                `${root}?lang=${language}`
            );
            for (const lang of ["de", "en"]) {
                await expect(
                    page.locator(`link[rel="alternate"][hreflang="${lang}"]`)
                ).toHaveAttribute("href", `${root}?lang=${lang}`);
            }
            await expect(
                page.locator('link[rel="alternate"][hreflang="x-default"]')
            ).toHaveAttribute("href", root);
            await expect(
                page.locator('meta[property="og:url"]')
            ).toHaveAttribute("content", `${root}?lang=${language}`);
        });
    });
});
