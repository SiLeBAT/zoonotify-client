import React from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import layoutDe from "../../../locales/de/new/Layout.json";
import layoutEn from "../../../locales/en/new/Layout.json";
import { BuiltPage } from "../../pages";
import { Header } from "../Header";

const Dummy = (): null => null;

const page = (path: string, labelKey: string, inMenu?: boolean): BuiltPage => ({
    path,
    labelKey,
    Component: Dummy,
    inMenu,
});

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: "de",
        fallbackLng: false,
        ns: ["new/Layout"],
        resources: {
            de: {
                "new/Layout": {
                    ...layoutDe,
                    menu: { ...layoutDe.menu, demo: "Demoseite" },
                },
            },
            en: {
                "new/Layout": {
                    ...layoutEn,
                    menu: { ...layoutEn.menu, demo: "Demo page" },
                },
            },
        },
    });
});

afterEach(() => i18n.changeLanguage("de"));

const renderHeader = (pages: readonly BuiltPage[]): void => {
    render(
        <MemoryRouter>
            <Header pages={pages} />
        </MemoryRouter>
    );
};

describe("Header", () => {
    it("has no navigation while no page is built, and says so in the menu", async () => {
        renderHeader([]);

        expect(
            screen.queryByRole("navigation", { name: "Hauptnavigation" })
        ).not.toBeInTheDocument();

        await userEvent.click(
            screen.getByRole("button", { name: "Menü öffnen" })
        );

        const menu = screen.getByRole("dialog", { name: "Menü" });
        expect(within(menu).getByText(layoutDe.menu.empty)).toBeVisible();
    });

    it("lists the built pages, and only those meant for the menu", async () => {
        renderHeader([
            page("demo", "menu.demo"),
            page("hidden", "menu.hidden", false),
        ]);

        const nav = screen.getByRole("navigation", { name: "Hauptnavigation" });
        expect(within(nav).getAllByRole("link")).toHaveLength(1);
        expect(
            within(nav).getByRole("link", { name: "Demoseite" })
        ).toHaveAttribute("href", "/demo");
    });

    it("puts pages of the data group under a Daten dropdown", async () => {
        renderHeader([
            { ...page("explore/demo", "menu.demo"), group: "data" },
            page("other", "menu.demo"),
        ]);

        const nav = screen.getByRole("navigation", { name: "Hauptnavigation" });
        // The dropdown button replaces the page's own top-level link.
        expect(within(nav).getAllByRole("link")).toHaveLength(1);
        await userEvent.click(
            within(nav).getByRole("button", { name: /^Daten/ })
        );
        expect(
            screen.getByRole("menuitem", { name: "Demoseite" })
        ).toHaveAttribute("href", "/explore/demo");
    });

    it("switches the language and marks the active one", async () => {
        renderHeader([]);

        const de = screen.getByRole("button", { name: "Deutsch" });
        const en = screen.getByRole("button", { name: "English" });
        expect(de).toHaveAttribute("aria-pressed", "true");

        await userEvent.click(en);

        expect(i18n.language).toBe("en");
        expect(screen.getByRole("button", { name: "English" })).toHaveAttribute(
            "aria-pressed",
            "true"
        );
        expect(
            screen.getByRole("button", { name: "Open menu" })
        ).toBeInTheDocument();
    });
});
