import React from "react";
import { render, screen } from "@testing-library/react";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import homeEn from "../../../locales/en/new/Home.json";
import { DatasetTiles } from "../DatasetTiles";

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: "en",
        fallbackLng: false,
        ns: ["new/Home"],
        resources: { en: { "new/Home": homeEn } },
    });
});

const show = (
    load: React.ComponentProps<typeof DatasetTiles>["load"]
): ReturnType<typeof render> =>
    render(
        <MemoryRouter>
            <DatasetTiles load={load} />
        </MemoryRouter>
    );

it("links each tile to its explorer dataset, before any number arrives", () => {
    show(() => new Promise(() => undefined));
    expect(screen.getByRole("link", { name: /Prevalence/ })).toHaveAttribute(
        "href",
        "/explore/prevalence"
    );
    expect(
        screen.getByRole("link", { name: /Antibiotic resistance/ })
    ).toHaveAttribute("href", "/explore/resistance");
    expect(
        screen.getByRole("link", { name: /Microbiological typing/ })
    ).toHaveAttribute("href", "/explore/typing");
});

it("adds count and year range when they arrive", async () => {
    show(async (dataset) =>
        dataset === "prevalence"
            ? { count: 12345, yearFrom: 2009, yearTo: 2023 }
            : {}
    );
    expect(await screen.findByText(/12,345/)).toBeInTheDocument();
    expect(screen.getByText("2009–2023")).toBeInTheDocument();
});

it("drops the numbers of a failed query and keeps the tile", async () => {
    show(async () => {
        throw new Error("boom");
    });
    expect(screen.getAllByRole("link")).toHaveLength(3);
    expect(screen.queryByText(/data point/)).not.toBeInTheDocument();
});
