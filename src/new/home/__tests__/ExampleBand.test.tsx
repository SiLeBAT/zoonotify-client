import React from "react";
import { render, screen, within } from "@testing-library/react";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import homeEn from "../../../locales/en/new/Home.json";
import { ExampleBand } from "../ExampleBand";
import { EXAMPLES } from "../examples";

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: "en",
        fallbackLng: false,
        ns: ["new/Home"],
        resources: { en: { "new/Home": homeEn } },
    });
});

const show = (
    load: React.ComponentProps<typeof ExampleBand>["load"]
): ReturnType<typeof render> =>
    render(
        <MemoryRouter>
            <ExampleBand load={load} />
        </MemoryRouter>
    );

const label = (id: string): string =>
    (homeEn.chain.examples as Record<string, string>)[id];

it("groups the examples under the three stages as links into the explorer", () => {
    show(() => new Promise(() => undefined));
    const stages = ["Feed", "Animals", "Food"].map((name) =>
        screen.getByRole("heading", { name })
    );
    expect(stages).toHaveLength(3);
    const feed = EXAMPLES.find((e) => e.stage === "feed");
    const link = screen.getByRole("link", {
        name: new RegExp(label(feed?.id ?? "")),
    });
    expect(link.getAttribute("href")).toMatch(
        /^\/explore\/prevalence\/chart\?microorganism=Salmonella%20spp\.&superCategorySampleOrigin=Feed&lang=en$/
    );
    expect(screen.getAllByRole("link")).toHaveLength(EXAMPLES.length);
});

it("shows each count when it arrives", async () => {
    show(async () => 1234);
    const feed = EXAMPLES[0];
    const link = await screen.findByRole("link", {
        name: new RegExp(`${label(feed.id)}.*1,234`),
    });
    expect(link).toBeInTheDocument();
});

it("hides an example whose count is 0 and a stage that has none left", async () => {
    show(async (url) => (url.includes("Feed") ? 0 : 5));
    await screen.findAllByText(/\(5\)/);
    expect(
        screen.queryByRole("link", {
            name: new RegExp(label("feed-salmonella")),
        })
    ).not.toBeInTheDocument();
    expect(
        screen.queryByRole("heading", { name: "Feed" })
    ).not.toBeInTheDocument();
    expect(
        screen.getByRole("heading", { name: "Animals" })
    ).toBeInTheDocument();
});

it("keeps an example whose query failed, without a number", async () => {
    show(async (url) => {
        if (url.includes("Feed")) throw new Error("boom");
        return 5;
    });
    await screen.findAllByText(/\(5\)/);
    const link = screen.getByRole("link", {
        name: new RegExp(label("feed-salmonella")),
    });
    expect(within(link).queryByText(/\(/)).not.toBeInTheDocument();
});
