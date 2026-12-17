import React from "react";
import { render, screen, within } from "@testing-library/react";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import linkPagesEn from "../../../../locales/en/new/LinkPages.json";
import markdownEn from "../../../../locales/en/new/Markdown.json";
import { callApiService } from "../../../../app/shared/infrastructure/api/callApi.service";
import { DataProtection } from "../DataProtection";
import { ExternalLinks } from "../ExternalLinks";

jest.mock("../../../../app/shared/infrastructure/api/callApi.service");
const call = callApiService as jest.Mock;

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: "en",
        fallbackLng: false,
        ns: ["new/LinkPages", "new/Markdown"],
        resources: {
            en: { "new/LinkPages": linkPagesEn, "new/Markdown": markdownEn },
        },
    });
});
afterEach(() => call.mockReset());

const renderPage = (page: React.ReactElement): void => {
    render(<MemoryRouter>{page}</MemoryRouter>);
};

describe("ExternalLinks", () => {
    it("shows the cards in the fixed order, hides empty categories, links open a new tab", async () => {
        call.mockResolvedValue({
            status: 200,
            data: {
                data: [
                    {
                        category: "LEGAL_REGULATION",
                        content: "- [Directive](https://eur-lex.europa.eu/x)",
                    },
                    { category: "REPORTS", content: "" },
                    {
                        category: "ONLINE_TOOLS",
                        content: "- [Survstat](https://survstat.rki.de/)",
                    },
                ],
            },
        });
        renderPage(<ExternalLinks />);

        const headings = await screen.findAllByRole("heading", { level: 2 });
        expect(headings.map((h) => h.textContent)).toEqual([
            "Online tools",
            "Legal regulation",
        ]);
        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
            linkPagesEn.links.title
        );
        const link = screen.getByRole("link", { name: /Survstat/ });
        expect(link).toHaveAttribute("target", "_blank");
        expect(link).toHaveAttribute("rel", "noopener noreferrer");
        expect(link).toHaveAccessibleName(`Survstat (${markdownEn.newTab})`);
    });

    it("shows an error text when the CMS fails", async () => {
        call.mockRejectedValue(new Error("down"));
        renderPage(<ExternalLinks />);
        expect(await screen.findByRole("alert")).toHaveTextContent(
            linkPagesEn.links.unavailable
        );
    });
});

describe("DataProtection", () => {
    it("renders the declaration: headings from level 2, none skipped", async () => {
        call.mockResolvedValue({
            status: 200,
            data: {
                data: {
                    subheading: "Intro",
                    content:
                        "## 1. Who\n\nText [mail](mailto:a@b.de)\n\n### 1.1 Sub\n\nMore",
                },
            },
        });
        renderPage(<DataProtection />);

        const main = await screen.findByText("Intro");
        expect(main).toBeInTheDocument();
        const levels = screen
            .getAllByRole("heading")
            .map((h) => Number(h.tagName[1]));
        expect(levels).toEqual([1, 2, 3]);
    });

    it("shows an error text when the declaration is empty or fails", async () => {
        call.mockResolvedValue({
            status: 200,
            data: { data: { content: "" } },
        });
        renderPage(<DataProtection />);
        expect(
            within(await screen.findByRole("alert")).getByText(
                linkPagesEn.dataProtection.unavailable
            )
        ).toBeInTheDocument();
    });
});
