import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import markdownEn from "../../../locales/en/new/Markdown.json";
import { Markdown } from "../Markdown";

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: "en",
        fallbackLng: false,
        ns: ["new/Markdown"],
        resources: { en: { "new/Markdown": markdownEn } },
    });
});

const TEXT =
    'Intro\n\n<table id="3a">Table 3a: _Campylobacter_ test\n</table>\n\nEnd';

describe("Markdown terms (onTerm)", () => {
    it("turns a <table id> into a button that reports its id", () => {
        const onTerm = jest.fn();
        render(
            <MemoryRouter>
                <Markdown onTerm={onTerm}>{TEXT}</Markdown>
            </MemoryRouter>
        );
        const button = screen.getByRole("button", {
            name: /Table 3a: Campylobacter test/,
        });
        fireEvent.click(button);
        expect(onTerm).toHaveBeenCalledWith("3a");
        expect(screen.queryByRole("table")).toBeNull();
    });

    it("keeps the table as it was without onTerm", () => {
        render(
            <MemoryRouter>
                <Markdown>{TEXT}</Markdown>
            </MemoryRouter>
        );
        expect(screen.queryByRole("button")).toBeNull();
    });
});
