import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import explorerEn from "../../../../locales/en/new/Explorer.json";
import helpEn from "../../../../locales/en/new/Help.json";
import markdownEn from "../../../../locales/en/new/Markdown.json";
import { FilterInfo } from "../FilterInfo";
import { HelpPanel } from "../HelpPanel";
import { HelpProvider } from "../HelpContext";
import { loadHelpText, loadInformations } from "../loadHelp";
import { BuiltPagesContext } from "../../../markdown/builtPagesContext";
import { loadMethodologyAnchor } from "../methodology";
import { ViewHelp } from "../ViewHelp";

jest.mock("../loadHelp", () => ({
    loadHelpText: jest.fn(),
    loadInformations: jest.fn(),
    peekInformations: jest.fn(() => undefined),
}));
jest.mock("../methodology", () => ({
    ...jest.requireActual("../methodology"),
    loadMethodologyAnchor: jest.fn(),
}));
const anchorOf = loadMethodologyAnchor as jest.Mock;
const helpText = loadHelpText as jest.Mock;
const informations = loadInformations as jest.Mock;

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: "en",
        fallbackLng: false,
        ns: ["new/Help", "new/Explorer", "new/Markdown"],
        resources: {
            en: {
                "new/Help": helpEn,
                "new/Explorer": explorerEn,
                "new/Markdown": markdownEn,
            },
        },
    });
});

const renderHelp = (): void => {
    render(
        <MemoryRouter>
            <HelpProvider dataset="prevalence" view="table">
                <ViewHelp />
                <HelpPanel />
            </HelpProvider>
        </MemoryRouter>
    );
};

beforeEach(() => anchorOf.mockResolvedValue(undefined));

describe("the view's ? panel", () => {
    it("links to the view's anchor on the Methodology page once it is built", async () => {
        helpText.mockResolvedValue({ body: "x" });
        anchorOf.mockResolvedValue("sec-86");
        render(
            <MemoryRouter>
                <BuiltPagesContext.Provider value={[{ path: "methodology" }]}>
                    <HelpProvider dataset="prevalence" view="chart">
                        <ViewHelp />
                        <HelpPanel />
                    </HelpProvider>
                </BuiltPagesContext.Provider>
            </MemoryRouter>
        );
        await userEvent.click(screen.getByRole("button", { name: /Help for/ }));
        const link = await screen.findByRole("link", { name: /Methodology/ });
        await waitFor(() =>
            expect(link).toHaveAttribute("href", "/methodology#sec-86")
        );
    });
    it("links to the Methodology page without an anchor when none is found", async () => {
        helpText.mockResolvedValue({});
        render(
            <MemoryRouter>
                <BuiltPagesContext.Provider value={[{ path: "methodology" }]}>
                    <HelpProvider dataset="resistance" view="table">
                        <ViewHelp />
                        <HelpPanel />
                    </HelpProvider>
                </BuiltPagesContext.Provider>
            </MemoryRouter>
        );
        await userEvent.click(screen.getByRole("button", { name: /Help for/ }));
        expect(
            await screen.findByRole("link", { name: /Methodology/ })
        ).toHaveAttribute("href", "/methodology");
    });

    it("opens as a disclosure, shows the text and the Methodology link", async () => {
        helpText.mockResolvedValue({ body: "Some **help**" });
        renderHelp();
        const button = screen.getByRole("button", {
            name: "Help for this view",
        });
        expect(button).toHaveAttribute("aria-expanded", "false");
        await userEvent.click(button);
        expect(button).toHaveAttribute("aria-expanded", "true");
        expect(await screen.findByText("help")).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "More in the Methodology →" })
        ).toHaveAttribute("href", "/");
    });
    it("keeps only the link when there is no text, and still has its ?", async () => {
        helpText.mockResolvedValue({});
        renderHelp();
        await userEvent.click(screen.getByRole("button", { name: /Help for/ }));
        expect(await screen.findByText(/no help text/)).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: /Methodology/ })
        ).toBeInTheDocument();
    });
    it("says so, and keeps the link, when the text cannot be loaded", async () => {
        helpText.mockRejectedValue(new Error("down"));
        renderHelp();
        await userEvent.click(screen.getByRole("button", { name: /Help for/ }));
        expect(
            await screen.findByText(/could not be loaded/)
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /Methodology/ })).toBeVisible();
    });
    it("closes with Escape and the close button, and returns focus to the ?", async () => {
        helpText.mockResolvedValue({ body: "x" });
        renderHelp();
        const button = screen.getByRole("button", { name: /Help for/ });
        await userEvent.click(button);
        await screen.findByRole("region", { name: /Help: / });
        await userEvent.keyboard("{Tab}{Escape}");
        await userEvent.click(button);
        expect(button).toHaveAttribute("aria-expanded", "true");
        await userEvent.click(
            screen.getByRole("button", { name: "Close help" })
        );
        expect(button).toHaveAttribute("aria-expanded", "false");
        expect(screen.queryByRole("region", { name: /Help: / })).toBeNull();
        expect(button).toHaveFocus();
    });
});

describe("a filter's i", () => {
    const show = (): void => {
        render(
            <MemoryRouter>
                <FilterInfo subject="matrix" name="Matrix" id="m-info">
                    <h3>Matrix</h3>
                </FilterInfo>
            </MemoryRouter>
        );
    };
    it("is a disclosure that opens the CMS text in place, by keyboard", async () => {
        informations.mockResolvedValue([
            { title: "matrix", content: "The sample matrix." },
        ]);
        show();
        const button = await screen.findByRole("button", {
            name: "Information on Matrix",
        });
        button.focus();
        await userEvent.keyboard("{Enter}");
        expect(button).toHaveAttribute("aria-expanded", "true");
        expect(screen.getByText("The sample matrix.")).toBeInTheDocument();
        await userEvent.keyboard("{Enter}");
        expect(button).toHaveAttribute("aria-expanded", "false");
        expect(screen.queryByText("The sample matrix.")).toBeNull();
    });
    it("is absent when the CMS has no entry", async () => {
        informations.mockResolvedValue([{ title: "Other", content: "x" }]);
        show();
        await waitFor(() => expect(informations).toHaveBeenCalled());
        expect(screen.queryByRole("button")).toBeNull();
        expect(screen.getByRole("heading", { name: "Matrix" })).toBeVisible();
    });
});
