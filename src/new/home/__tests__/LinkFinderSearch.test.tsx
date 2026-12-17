import React from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import finderDe from "../../../locales/de/new/LinkFinder.json";
import finderEn from "../../../locales/en/new/LinkFinder.json";
import homeDe from "../../../locales/de/new/Home.json";
import homeEn from "../../../locales/en/new/Home.json";
import {
    FoundLink,
    LinkFinder,
    LinkFinderResult,
} from "../../../app/link_finder";
import { LinkFinderSearch } from "../LinkFinderSearch";
import { LinkTarget } from "../linkTarget";

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: "de",
        fallbackLng: false,
        ns: ["new/LinkFinder", "new/Home"],
        resources: {
            de: { "new/LinkFinder": finderDe, "new/Home": homeDe },
            en: { "new/LinkFinder": finderEn, "new/Home": homeEn },
        },
    });
});

const link = (over: Partial<FoundLink> = {}): FoundLink => ({
    page: "prevalence",
    filters: {},
    url: "/prevalence?microorganism=Salmonella%20spp.&lang=de",
    labels: [{ dim: "microorganism", text: "Salmonella spp." }],
    dropped: [],
    ...over,
});

const finderReturning = (
    result: LinkFinderResult | Error
): { finder: LinkFinder; find: jest.Mock } => {
    const find = jest.fn(async () => {
        if (result instanceof Error) throw result;
        return result;
    });
    return { finder: { find } as unknown as LinkFinder, find };
};

const index = { newestYear: async () => 2021 };
const resolve = (url: string): LinkTarget => ({
    kind: "page",
    href: `/x${url}`,
});

function show(
    finder: LinkFinder,
    examples: string[] = []
): ReturnType<typeof render> {
    return render(
        <MemoryRouter>
            <LinkFinderSearch
                finder={finder}
                index={index}
                examples={examples}
                resolve={resolve}
            />
        </MemoryRouter>
    );
}

async function search(text: string): Promise<void> {
    await userEvent.type(screen.getByRole("searchbox"), `${text}{enter}`);
}

it("shows the scope hint, tied to the box", () => {
    show(finderReturning({ links: [], unmatched: [] }).finder);
    const box = screen.getByRole("searchbox");
    expect(box).toHaveAccessibleDescription(finderDe.ScopeHint);
});

it("announces the number of links in a status region and lists them", async () => {
    show(
        finderReturning({
            links: [link(), link({ url: "/prevalence?x=1" })],
            unmatched: [],
        }).finder
    );
    await search("Salmonellen");
    expect(await screen.findByRole("status")).toHaveTextContent(
        "2 Links gefunden."
    );
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    const first = within(items[0]).getByRole("link");
    expect(first).toHaveAttribute(
        "href",
        "/x/prevalence?microorganism=Salmonella%20spp.&lang=de"
    );
    expect(first).toHaveTextContent("Prävalenz");
});

it("says what a closest link dropped and names the words it did not recognise", async () => {
    show(
        finderReturning({
            links: [
                link({
                    closest: true,
                    dropped: [{ dim: "samplingYear", text: "2021" }],
                }),
            ],
            unmatched: ["foo"],
        }).finder
    );
    await search("x");
    expect(await screen.findByText("nächster Treffer")).toBeInTheDocument();
    expect(screen.getByText("ohne: 2021")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Nicht erkannt: foo");
});

it("offers an organism chooser when none is named and re-runs with the choice", async () => {
    const { finder, find } = finderReturning({
        links: [],
        unmatched: [],
        chooseOrganism: [
            { organism: "Salmonella spp.", label: "Salmonella spp." },
            { organism: "Campylobacter spp.", label: "Campylobacter spp." },
        ],
    });
    show(finder);
    await search("Resistenz");
    const group = await screen.findByRole("group", {
        name: finderDe.ChooseOrganism,
    });
    expect(screen.getByRole("status")).toHaveTextContent(
        finderDe.ChooseOrganism
    );
    await userEvent.click(
        within(group).getByRole("button", { name: "Campylobacter spp." })
    );
    expect(find).toHaveBeenLastCalledWith(
        "Resistenz",
        "de",
        index,
        "Campylobacter spp."
    );
});

it("says so when nothing is found, and when the search is unavailable", async () => {
    const none = show(finderReturning({ links: [], unmatched: [] }).finder);
    await search("zzz");
    expect(await screen.findByRole("status")).toHaveTextContent(
        /^Keine Links gefunden/
    );
    none.unmount();
    show(finderReturning(new Error("down")).finder);
    await search("zzz");
    expect(await screen.findByRole("status")).toHaveTextContent(
        /^Die Suche ist gerade nicht verfügbar/
    );
});

it("runs an example chip as a search", async () => {
    const { finder, find } = finderReturning({
        links: [link()],
        unmatched: [],
    });
    show(finder, ["MRSA bei Rindern"]);
    await userEvent.click(
        screen.getByRole("button", { name: "MRSA bei Rindern" })
    );
    expect(find).toHaveBeenCalledWith(
        "MRSA bei Rindern",
        "de",
        index,
        undefined
    );
    expect(screen.getByRole("searchbox")).toHaveValue("MRSA bei Rindern");
});
