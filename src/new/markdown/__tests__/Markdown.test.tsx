import React from "react";
import { render, screen, within } from "@testing-library/react";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import markdownDe from "../../../locales/de/new/Markdown.json";
import markdownEn from "../../../locales/en/new/Markdown.json";
import { Markdown } from "../Markdown";
import welcomeEn from "./fixtures/welcome-prod-en.json";
import welcomeDe from "./fixtures/welcome-prod-de.json";
import explanationsEn from "./fixtures/explanations-prod-en.json";
import amuEn from "./fixtures/amu-page-prod-en.json";
import amuDe from "./fixtures/amu-page-prod-de.json";
import countsEn from "./fixtures/microbial-counts-prod-en.json";

const linkContext = {
    origin: "https://zoonotify.bfr.berlin",
    basePath: "/new",
    builtPages: [
        { path: "explore/prevalence" },
        { path: "explore/resistance" },
    ],
};

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: "en",
        fallbackLng: false,
        ns: ["new/Markdown"],
        resources: {
            en: { "new/Markdown": markdownEn },
            de: { "new/Markdown": markdownDe },
        },
    });
});

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
const show = (text: string | undefined) =>
    render(
        <MemoryRouter basename="/new">
            <Markdown linkContext={linkContext}>{text}</Markdown>
        </MemoryRouter>
    );

describe("Markdown", () => {
    it("renders nothing for empty text", () => {
        const { container } = show("  ");
        expect(container).toBeEmptyDOMElement();
    });

    describe("inline HTML (production's texts)", () => {
        it("keeps centred paragraphs, image width and headings written as HTML", () => {
            show(countsEn.data[0].description);
            const image = screen.getByRole("img", {
                name: /NO_samples_analyzed/,
            });
            expect(image).toHaveAttribute("width", "98%");
            expect(image).toHaveStyle({ maxWidth: "100%", height: "auto" });
            const heading = screen.getByText("Currrent data availability");
            expect(heading.closest("[style]")).toHaveStyle({
                textAlign: "center",
            });
            expect(heading.closest("h2")).not.toBeNull();
        });

        it("renders the antimicrobial text with its headings and links", () => {
            show(amuEn.data.description);
            expect(
                screen.getByRole("heading", { level: 2, name: /Excel tool/ })
            ).toBeInTheDocument();
            expect(
                screen.getByRole("link", { name: /BfR website/ })
            ).toHaveAttribute("target", "_blank");
        });

        it("renders the German text without leaving Markdown syntax behind", () => {
            const { container } = show(amuDe.data.description);
            expect(container.textContent).not.toMatch(/\]\(|\*\*|^##/m);
        });
    });

    describe("links", () => {
        it("rewrites a link into ZooNotify to the new URL and routes it without a reload", () => {
            show(
                "[sample](/antibiotic-resistance?view=trend&microorganism=E.+coli&lang=en)"
            );
            const link = screen.getByRole("link", { name: "sample" });
            expect(link.getAttribute("href")).toMatch(
                /^\/explore\/resistance\/trend\?/
            );
            expect(link).not.toHaveAttribute("target");
            expect(
                within(link).queryByText(/opens in a new tab/)
            ).not.toBeInTheDocument();
        });

        it("keeps a not-yet-built target as a plain same-tab link to the current frontend", () => {
            show("[evals](/evaluations?lang=en)");
            const link = screen.getByRole("link", { name: "evals" });
            expect(link).toHaveAttribute(
                "href",
                "https://zoonotify.bfr.berlin/evaluations?lang=en"
            );
            expect(link).not.toHaveAttribute("target");
        });

        it("opens other links, uploads included, in a new tab that is announced", () => {
            show(
                "[bfr](https://www.bfr.bund.de/en/) [file](https://zoonotify.bfr.berlin/cms/uploads/a_1.pdf)"
            );
            for (const name of ["bfr", "file"]) {
                const link = screen.getByRole("link", {
                    name: `${name} (opens in a new tab)`,
                });
                expect(link).toHaveAttribute("target", "_blank");
                expect(link).toHaveAttribute("rel", "noopener noreferrer");
                expect(link.querySelector("svg")).not.toBeNull();
            }
        });

        it("announces the new tab in German", async () => {
            await i18n.changeLanguage("de");
            show("[bfr](https://www.bfr.bund.de/)");
            expect(
                screen.getByRole("link", { name: "bfr (öffnet in neuem Tab)" })
            ).toBeInTheDocument();
            await i18n.changeLanguage("en");
        });

        it("shows the text of a link whose destination is unusable, not a link to the same page", () => {
            show("[broken](/evaluations?x=%2C%)");
            expect(screen.getByText("broken")).toBeInTheDocument();
            expect(screen.queryByRole("link")).not.toBeInTheDocument();
        });

        it("applies the tab rule to every link of the production texts", () => {
            const texts = [
                ...welcomeEn.data.content.split("\n\n"),
                ...welcomeDe.data.content.split("\n\n"),
                ...explanationsEn.data.map(
                    (e: { description: string }) => e.description
                ),
            ];
            const { container } = show(texts.join("\n\n"));
            const links = Array.from(container.querySelectorAll("a[href]"));
            expect(links.length).toBeGreaterThan(30);
            const wrong = links
                .filter((link) => {
                    const href = link.getAttribute("href") ?? "";
                    const sameApp =
                        href.startsWith("/explore/") ||
                        href.startsWith("https://zoonotify.bfr.berlin/") ||
                        href.startsWith("#");
                    const opensNewTab =
                        link.getAttribute("target") === "_blank" &&
                        link.getAttribute("rel") === "noopener noreferrer";
                    return sameApp && !href.includes("/cms/uploads")
                        ? link.hasAttribute("target")
                        : !opensNewTab;
                })
                .map((link) => link.getAttribute("href"));
            expect(wrong).toEqual([]);
        });
    });

    describe("images and tables", () => {
        it("scrolls a wide table inside its own focusable box", () => {
            show("| a | b |\n|---|---|\n| 1 | 2 |");
            const box = screen.getByRole("region", {
                name: "Table, scrolls sideways",
            });
            expect(box).toHaveAttribute("tabindex", "0");
            expect(box).toHaveStyle({ overflowX: "auto", maxWidth: "100%" });
            expect(within(box).getByRole("table")).toBeInTheDocument();
        });

        it("renders the explanations' HTML tables inside the box", () => {
            show(
                explanationsEn.data
                    .map((e: { description: string }) => e.description)
                    .join("\n\n")
            );
            expect(screen.getAllByRole("region").length).toBeGreaterThan(0);
        });
    });
});
