import layoutDe from "../../src/locales/de/new/Layout.json";
import layoutEn from "../../src/locales/en/new/Layout.json";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { expectNoHorizontalScroll } from "./support/a11y";
import { activateByKeyboard } from "./support/keyboard";
import { visit } from "./support/visit";

const LAYOUT = { de: layoutDe, en: layoutEn } as const;

inBothLanguages("header", (language) => {
    const text = LAYOUT[language];

    test("@smoke the language switch keeps the URL's query", async ({
        page,
    }) => {
        await visit(page, "?filter=1&x=a", language);
        const other = language === "de" ? "en" : "de";

        await page
            .getByRole("button", {
                name: other === "de" ? "Deutsch" : "English",
                exact: true,
            })
            .click();

        await expect(page.locator("html")).toHaveAttribute("lang", other);
        const params = new URL(page.url()).searchParams;
        expect(params.get("lang")).toBe(other);
        expect(params.get("filter")).toBe("1");
        expect(params.get("x")).toBe("a");
    });

    test("the active language is marked", async ({ page }) => {
        await visit(page, "", language);

        await expect(
            page.getByRole("button", { name: "Deutsch", exact: true })
        ).toHaveAttribute("aria-pressed", String(language === "de"));
        await expect(
            page.getByRole("button", { name: "English", exact: true })
        ).toHaveAttribute("aria-pressed", String(language === "en"));
    });

    test("the menu lists the built pages under Daten", async ({
        page,
        viewport,
    }) => {
        await visit(page, "", language);

        const toggle = page.getByRole("button", { name: text.header.openMenu });
        if (viewport && viewport.width >= 640) {
            await expect(toggle).toBeHidden();
            await expect(
                page
                    .getByRole("navigation", { name: text.header.navigation })
                    .getByRole("button", {
                        name: new RegExp(`^${text.menu.data}`),
                    })
            ).toBeVisible();
        } else {
            await expect(toggle).toBeVisible();
        }
    });

    test("the language can be switched by keyboard only", async ({ page }) => {
        await visit(page, "?x=1", language);
        const other = language === "de" ? "en" : "de";

        await activateByKeyboard(
            page,
            page.getByRole("button", {
                name: other === "de" ? "Deutsch" : "English",
                exact: true,
            })
        );

        await expect(page.locator("html")).toHaveAttribute("lang", other);
        expect(new URL(page.url()).searchParams.get("x")).toBe("1");
    });

    test("the skip link moves focus to the page", async ({ page }) => {
        await visit(page, "", language);

        await page.keyboard.press("Tab");
        await expect(
            page.getByRole("link", { name: text.skipToContent })
        ).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(page.locator("main")).toBeFocused();
    });

    test.describe("on a phone", () => {
        test.beforeEach(({ viewport }) => {
            test.skip(!viewport || viewport.width >= 640, "phone layout only");
        });

        test("☰ opens a full-screen menu and Escape closes it", async ({
            page,
        }) => {
            await visit(page, "", language);

            await activateByKeyboard(
                page,
                page.getByRole("button", { name: text.header.openMenu })
            );

            const menu = page.getByRole("dialog", { name: text.menu.title });
            await expect(menu).toBeVisible();
            await expect(
                menu.getByRole("link", { name: text.menu.prevalence })
            ).toBeVisible();
            const box = await menu.boundingBox();
            expect(box).toMatchObject({ x: 0, y: 0, width: 360 });
            expect(box?.height).toBe(page.viewportSize()?.height);

            await page.keyboard.press("Escape");
            await expect(menu).toBeHidden();
            await expect(
                page.getByRole("button", { name: text.header.openMenu })
            ).toBeFocused();
        });

        test("the footer stacks", async ({ page }) => {
            await visit(page, "", language);

            const direction = await page
                .getByRole("contentinfo")
                .evaluate((el) => getComputedStyle(el).flexDirection);
            expect(direction).toBe("column");
            await expectNoHorizontalScroll(page);
        });
    });
});
