import React from "react";
import {
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import { MemoryRouter, Route } from "react-router-dom";
import type { Location } from "history";
import { callApiService } from "../../../shared/infrastructure/api/callApi.service";
import { MicrobialTypingPageComponent } from "../MicrobialTypingPage.component";
import type { TypingResult } from "../typingData";

jest.mock("../../../shared/infrastructure/api/callApi.service", () => ({
    callApiService: jest.fn(),
}));
const mockedCallApiService = callApiService as jest.MockedFunction<
    typeof callApiService
>;

jest.mock("../../../shared/components/layout/PageLayoutComponent", () => ({
    PageLayoutComponent: ({ children }: { children: React.ReactNode }) => (
        <div>{children}</div>
    ),
}));

let mockLanguage = "en";
jest.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) => key,
        i18n: { language: mockLanguage },
    }),
}));

// jsdom lays nothing out, so ResponsiveContainer would measure 0×0 and draw
// no chart. Give the real chart a fixed size instead.
jest.mock("recharts", () => {
    const actual = jest.requireActual("recharts");
    const { cloneElement } = jest.requireActual("react");
    return {
        ...actual,
        ResponsiveContainer: ({
            children,
            height,
        }: {
            children: React.ReactElement;
            height: number;
        }) => cloneElement(children, { width: 900, height }),
    };
});

function row(
    samplingYear: number,
    origin: string,
    matrix: string,
    stage: string,
    n: number,
    serovar: string,
    isolates: number
): TypingResult {
    return {
        samplingYear,
        numberOfIsolates: n,
        numberOfIsolatesInSubgroup: isolates,
        sampleOrigin: { name: origin, documentId: `o-${origin}` },
        matrix: { name: matrix, documentId: `m-${matrix}` },
        samplingStage: { name: stage, documentId: `st-${stage}` },
        typingSubgroup: { name: serovar },
    };
}

const SALMONELLA_ROWS: TypingResult[] = [
    row(
        2021,
        "Fattening turkeys",
        "Fresh meat",
        "Retail",
        18,
        "S. Infantis",
        18
    ),
    row(2022, "Laying hens", "Faeces/dust", "Farm", 58, "S. Enteritidis", 40),
    row(2022, "Laying hens", "Faeces/dust", "Farm", 58, "S. Typhimurium", 18),
    row(2022, "Broilers", "Fresh meat", "Retail", 26, "S. Infantis", 26),
    // under the minimum N: listed in the Combinations picker, not plotted
    row(2022, "Calves", "Caecal content", "Slaughterhouse", 5, "S. Dublin", 5),
];

/** Stands in for the CMS: answers typing-results requests with the rows. */
function serve(rows: TypingResult[]): void {
    mockedCallApiService.mockImplementation(async (url: string) => {
        if (!url.includes("/typing-results")) return { status: 404 };
        return { status: 200, data: { data: rows } };
    });
}

const SALMONELLA = "?microorganism=Salmonella%20spp.";

/** Opens the typing page; `search` is appended to the organism's detail view. */
function renderPage(
    search = "",
    organism = SALMONELLA
): { location: () => Location } {
    let current: Location | undefined;
    render(
        <MemoryRouter
            initialEntries={[`/microbial-typing${organism}${search}`]}
        >
            <MicrobialTypingPageComponent />
            <Route
                path="*"
                render={({ location }) => {
                    current = location;
                    return null;
                }}
            />
        </MemoryRouter>
    );
    return { location: () => current as Location };
}

/** Ticks one option of a Search Options dropdown and closes its menu. */
function pick(label: RegExp, option: string): void {
    fireEvent.mouseDown(screen.getByRole("combobox", { name: label }));
    const listbox = screen.getByRole("listbox");
    fireEvent.click(within(listbox).getByRole("option", { name: option }));
    fireEvent.keyDown(listbox, { key: "Escape" });
}

describe("MicrobialTypingPage Salmonella serovar chart", () => {
    beforeEach(() => {
        mockedCallApiService.mockReset();
        mockLanguage = "en";
    });

    it("plots the latest sampling year, one bar per combination with its N", async () => {
        serve(SALMONELLA_ROWS);

        renderPage();

        expect(
            await screen.findByText("Laying hens, Faeces/dust, Farm, N = 58")
        ).toBeInTheDocument();
        expect(
            screen.getByText("Broilers, Fresh meat, Retail, N = 26")
        ).toBeInTheDocument();
        expect(screen.queryByText(/Fattening turkeys/)).not.toBeInTheDocument();
    });

    it("offers the sampling years newest first and replots the chosen one", async () => {
        serve(SALMONELLA_ROWS);
        const { location } = renderPage("&lang=en");

        const year = await screen.findByRole("combobox", {
            name: "SamplingYear",
        });
        expect(year).toHaveTextContent("2022");
        fireEvent.mouseDown(year);
        const listbox = screen.getByRole("listbox");
        expect(
            within(listbox)
                .getAllByRole("option")
                .map((o) => o.textContent)
        ).toEqual(["2022", "2021"]);

        fireEvent.click(within(listbox).getByRole("option", { name: "2021" }));

        expect(
            await screen.findByText(
                "Fattening turkeys, Fresh meat, Retail, N = 18"
            )
        ).toBeInTheDocument();
        expect(screen.queryByText(/Laying hens/)).not.toBeInTheDocument();
        const params = new URLSearchParams(location().search);
        expect(params.get("year")).toBe("2021");
        expect(params.get("lang")).toBe("en");
    });

    it("lists the year's combinations above the graph and plots only the ticked ones", async () => {
        serve(SALMONELLA_ROWS);
        renderPage();
        await screen.findByText("Laying hens, Faeces/dust, Farm, N = 58");

        fireEvent.mouseDown(
            screen.getByRole("combobox", { name: "Combinations" })
        );
        const listbox = screen.getByRole("listbox");
        const combinations = within(listbox).getAllByRole("option").slice(1); // after Select all
        expect(combinations.map((o) => o.textContent)).toEqual([
            "Laying hens, Faeces/dust, Farm (N=58)",
            "Broilers, Fresh meat, Retail (N=26)",
            "Calves, Caecal content, Slaughterhouse (N=5, data_not_plotted)",
        ]);
        const [layingHens, broilers, calves] = combinations;
        expect(within(layingHens).getByRole("checkbox")).toBeChecked();
        expect(within(broilers).getByRole("checkbox")).toBeChecked();
        // under the minimum N: listed for information, but not pickable
        expect(calves).toHaveAttribute("aria-disabled", "true");
        expect(within(calves).queryByRole("checkbox")).not.toBeInTheDocument();

        fireEvent.click(combinations[0]);

        expect(
            screen.queryByText("Laying hens, Faeces/dust, Farm, N = 58")
        ).not.toBeInTheDocument();
        expect(
            screen.getByText("Broilers, Fresh meat, Retail, N = 26")
        ).toBeInTheDocument();
    });

    it("keeps the ticked combinations in the URL by documentId", async () => {
        serve(SALMONELLA_ROWS);
        const { location } = renderPage("&lang=en");
        await screen.findByText("Laying hens, Faeces/dust, Farm, N = 58");

        pick(/^Combinations/, "Laying hens, Faeces/dust, Farm (N=58)");

        const params = new URLSearchParams(location().search);
        expect(params.getAll("combination")).toEqual([
            "o-Broilers|m-Fresh meat|st-Retail",
        ]);
        expect(params.get("lang")).toBe("en");
    });

    it("opens on the combinations a shared link names", async () => {
        serve(SALMONELLA_ROWS);

        renderPage(
            "&combination=" +
                encodeURIComponent("o-Broilers|m-Fresh meat|st-Retail")
        );

        expect(
            await screen.findByText("Broilers, Fresh meat, Retail, N = 26")
        ).toBeInTheDocument();
        expect(
            screen.queryByText("Laying hens, Faeces/dust, Farm, N = 58")
        ).not.toBeInTheDocument();
    });

    it("deselects and reselects every combination at once", async () => {
        serve(SALMONELLA_ROWS);
        const { location } = renderPage();
        await screen.findByText("Laying hens, Faeces/dust, Farm, N = 58");

        fireEvent.mouseDown(
            screen.getByRole("combobox", { name: "Combinations" })
        );
        fireEvent.click(screen.getByRole("option", { name: "DESELECT_ALL" }));

        expect(screen.queryByText(/, N = \d+$/)).not.toBeInTheDocument();
        expect(new URLSearchParams(location().search).get("combination")).toBe(
            ""
        );

        fireEvent.click(screen.getByRole("option", { name: "SELECT_ALL" }));

        expect(
            screen.getByText("Laying hens, Faeces/dust, Farm, N = 58")
        ).toBeInTheDocument();
        expect(
            screen.getByText("Broilers, Fresh meat, Retail, N = 26")
        ).toBeInTheDocument();
    });

    it("opens on no combination when a shared link deselected them all", async () => {
        serve(SALMONELLA_ROWS);

        renderPage("&combination=");

        await screen.findByRole("combobox", { name: "Combinations" });
        expect(screen.queryByText(/, N = \d+$/)).not.toBeInTheDocument();
    });

    it("starts again from every combination on a new year or Search", async () => {
        serve(SALMONELLA_ROWS);
        const BROILERS = encodeURIComponent(
            "o-Broilers|m-Fresh meat|st-Retail"
        );
        const { location } = renderPage(`&combination=${BROILERS}`);
        await screen.findByText("Broilers, Fresh meat, Retail, N = 26");

        fireEvent.click(screen.getByRole("button", { name: "Search" }));

        expect(
            await screen.findByText("Laying hens, Faeces/dust, Farm, N = 58")
        ).toBeInTheDocument();
        expect(
            new URLSearchParams(location().search).get("combination")
        ).toBeNull();

        pick(/^Combinations/, "Laying hens, Faeces/dust, Farm (N=58)");
        fireEvent.mouseDown(
            screen.getByRole("combobox", { name: "SamplingYear" })
        );
        fireEvent.click(screen.getByRole("option", { name: "2021" }));

        expect(
            new URLSearchParams(location().search).get("combination")
        ).toBeNull();
    });

    it("says so when the typing data cannot be loaded", async () => {
        mockedCallApiService.mockResolvedValue({ status: 403 });

        renderPage();

        expect(await screen.findByRole("alert")).toHaveTextContent("LoadError");
        expect(
            screen.queryByRole("combobox", { name: "SamplingYear" })
        ).not.toBeInTheDocument();
    });

    it("asks the CMS for the page's language", async () => {
        mockLanguage = "de";
        serve(SALMONELLA_ROWS);

        renderPage();

        await screen.findByRole("combobox", { name: "SamplingYear" });
        const url = decodeURIComponent(
            mockedCallApiService.mock.calls
                .map(([called]) => called as string)
                .find((called) => called.includes("/typing-results")) ?? ""
        );
        expect(url).toContain("/typing-results?locale=de");
        expect(url).toContain(
            "filters[microorganism][name][$eq]=Salmonella spp."
        );
    });

    it("lists the lumped serovars as one legend entry", async () => {
        // Twelve serovars in one combination: two of them fall outside the top ten.
        serve(
            Array.from({ length: 12 }, (_, i) =>
                row(
                    2022,
                    "Broilers",
                    "Faeces/dust",
                    "Farm",
                    120,
                    `S. Serovar${i + 1}`,
                    10
                )
            )
        );

        renderPage();

        expect(await screen.findByText("OtherSerovars")).toBeInTheDocument();
        expect(screen.getByText("S. Serovar1")).toBeInTheDocument();
        expect(screen.queryByText("S. Serovar12")).not.toBeInTheDocument();
    });

    it("opens on the year a shared link names", async () => {
        serve(SALMONELLA_ROWS);

        renderPage("&year=2021");

        expect(
            await screen.findByText(
                "Fattening turkeys, Fresh meat, Retail, N = 18"
            )
        ).toBeInTheDocument();
    });

    it("applies the chosen filters on Search and keeps them in the URL", async () => {
        serve(SALMONELLA_ROWS);
        const { location } = renderPage("&lang=en");
        await screen.findByText("Laying hens, Faeces/dust, Farm, N = 58");

        pick(/^SAMPLE_ORIGIN/, "Broilers");

        // nothing changes until Search is pressed
        expect(
            screen.queryAllByText("Laying hens, Faeces/dust, Farm, N = 58")
        ).not.toHaveLength(0);

        fireEvent.click(screen.getByRole("button", { name: "Search" }));

        expect(
            await screen.findByText("Broilers, Fresh meat, Retail, N = 26")
        ).toBeInTheDocument();
        expect(
            screen.queryByText(/^Laying hens, .* N = 58$/)
        ).not.toBeInTheDocument();
        const params = new URLSearchParams(location().search);
        expect(params.get("sampleOrigin")).toBe("o-Broilers");
        expect(params.get("lang")).toBe("en");
    });

    it("opens on the search a shared link names, and Reset clears it", async () => {
        serve(SALMONELLA_ROWS);
        const { location } = renderPage("&lang=en&sampleOrigin=o-Broilers");

        expect(
            await screen.findByText("Broilers, Fresh meat, Retail, N = 26")
        ).toBeInTheDocument();
        expect(
            screen.queryByText(/^Laying hens, .* N = 58$/)
        ).not.toBeInTheDocument();
        expect(
            screen.getByRole("combobox", { name: /^SAMPLE_ORIGIN/ })
        ).toHaveTextContent("Broilers");

        fireEvent.click(screen.getByRole("button", { name: "ResetFilters" }));

        expect(
            await screen.findByText("Laying hens, Faeces/dust, Farm, N = 58")
        ).toBeInTheDocument();
        expect(
            screen.getByRole("combobox", { name: /^SAMPLE_ORIGIN/ })
        ).not.toHaveTextContent("Broilers");
        const params = new URLSearchParams(location().search);
        expect(params.get("sampleOrigin")).toBeNull();
        expect(params.get("microorganism")).toBe("Salmonella spp.");
        expect(params.get("lang")).toBe("en");
    });

    it("explains a filter from the CMS information entry its title names", async () => {
        mockedCallApiService.mockImplementation(async (url: string) => {
            if (url.includes("/informations")) {
                return {
                    status: 200,
                    data: {
                        data: [
                            {
                                title: "Sample Origin",
                                content: "Where the sample was taken.",
                            },
                        ],
                    },
                };
            }
            return { status: 200, data: { data: SALMONELLA_ROWS } };
        });
        renderPage();

        fireEvent.click(
            screen.getByRole("button", { name: "More Info on Sample Origins" })
        );

        const dialog = await screen.findByRole("dialog");
        expect(dialog).toHaveTextContent("Sample Origin");
        expect(dialog).toHaveTextContent("Where the sample was taken.");
        const url = decodeURIComponent(
            mockedCallApiService.mock.calls
                .map(([u]) => u as string)
                .find((u) => u.includes("/informations")) ?? ""
        );
        expect(url).toContain("filters[title][$eqi]=SAMPLE_ORIGIN");
        expect(url).toContain("locale=en");
    });

    it.each([
        ["More Info on Sampling Year", "SamplingYear"],
        ["More Info on Combinations", "Combinations"],
    ])(
        "explains the graph filter behind %s from the CMS",
        async (button, title) => {
            mockedCallApiService.mockImplementation(async (url: string) => {
                if (url.includes("/informations")) {
                    return {
                        status: 200,
                        data: { data: [{ title, content: "Explained." }] },
                    };
                }
                return { status: 200, data: { data: SALMONELLA_ROWS } };
            });
            renderPage();
            await screen.findByText("Laying hens, Faeces/dust, Farm, N = 58");

            fireEvent.click(screen.getByRole("button", { name: button }));

            expect(await screen.findByRole("dialog")).toHaveTextContent(
                "Explained."
            );
            const url = decodeURIComponent(
                mockedCallApiService.mock.calls
                    .map(([u]) => u as string)
                    .find((u) => u.includes("/informations")) ?? ""
            );
            expect(url).toContain(`filters[title][$eqi]=${title}`);
        }
    );

    it("shows the CMS's typing information below the graph in the UI language", async () => {
        mockLanguage = "de";
        mockedCallApiService.mockImplementation(async (url: string) => {
            if (url.includes("/typing-information")) {
                return {
                    status: 200,
                    data: {
                        data: {
                            title: "Zu dieser Grafik",
                            description: "Serovare sind **gruppiert**.",
                        },
                    },
                };
            }
            if (url.includes("/typing-results")) {
                return { status: 200, data: { data: SALMONELLA_ROWS } };
            }
            return { status: 404 };
        });
        renderPage();

        const box = await screen.findByTestId("typing-information");
        expect(within(box).getByText("Zu dieser Grafik")).toBeInTheDocument();
        expect(within(box).getByText("gruppiert").tagName).toBe("STRONG");
        const chart = document.querySelector(".recharts-wrapper");
        expect(
            chart?.compareDocumentPosition(box) &
                Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
        const infoUrl = mockedCallApiService.mock.calls
            .map(([url]) => url)
            .find((url) => url.includes("/typing-information"));
        expect(infoUrl).toContain("locale=de");
    });

    it("shows no information box while the CMS has none", async () => {
        serve(SALMONELLA_ROWS);
        renderPage();

        await screen.findByRole("combobox", { name: "SamplingYear" });
        expect(
            screen.queryByTestId("typing-information")
        ).not.toBeInTheDocument();
    });
});

describe("MicrobialTypingPage Campylobacter species chart (#1954)", () => {
    beforeEach(() => {
        mockedCallApiService.mockReset();
        mockLanguage = "en";
    });

    const CAMPYLOBACTER = "?microorganism=Campylobacter%20spp.";
    const CAMPYLOBACTER_ROWS: TypingResult[] = [
        row(
            2024,
            "Broilers",
            "Caecal content",
            "Slaughterhouse",
            224,
            "C. coli",
            54
        ),
        row(
            2024,
            "Broilers",
            "Caecal content",
            "Slaughterhouse",
            224,
            "C. jejuni",
            170
        ),
        row(
            2024,
            "Fattening turkeys",
            "Neck skin",
            "Slaughterhouse",
            88,
            "C. coli",
            29
        ),
        row(
            2024,
            "Fattening turkeys",
            "Neck skin",
            "Slaughterhouse",
            88,
            "C. jejuni",
            57
        ),
        row(
            2024,
            "Fattening turkeys",
            "Neck skin",
            "Slaughterhouse",
            88,
            "C. lari",
            2
        ),
        // under the minimum N: listed in the Combinations picker, not plotted
        row(2024, "Roe deer", "Faeces", "Wild", 4, "C. jejuni", 4),
    ];

    it("plots the species per combination, as for Salmonella", async () => {
        serve(CAMPYLOBACTER_ROWS);

        renderPage("", CAMPYLOBACTER);

        expect(
            await screen.findByText(
                "Broilers, Caecal content, Slaughterhouse, N = 224"
            )
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "Fattening turkeys, Neck skin, Slaughterhouse, N = 88"
            )
        ).toBeInTheDocument();
        expect(screen.queryByText(/Roe deer/)).not.toBeInTheDocument();
        expect(screen.getByText("C. lari")).toBeInTheDocument();
        expect(screen.queryByText("NoChartYet")).not.toBeInTheDocument();
    });
});

describe("MicrobialTypingPage Listeria serogroup chart (#1955)", () => {
    beforeEach(() => {
        mockedCallApiService.mockReset();
        mockLanguage = "en";
    });

    const LISTERIA = "?microorganism=Listeria%20monocytogenes";
    // Ranked by isolates, IVb would lead: the legend must not follow that.
    const LISTERIA_ROWS: TypingResult[] = [
        row(2024, "Wild ruminants", "Fresh meat", "Retail", 34, "IVb", 13),
        row(2024, "Wild ruminants", "Fresh meat", "Retail", 34, "IIa", 17),
        row(2024, "Wild ruminants", "Fresh meat", "Retail", 34, "IIc", 2),
        row(2024, "Wild ruminants", "Fresh meat", "Retail", 34, "IVa", 1),
        row(2024, "Wild ruminants", "Fresh meat", "Retail", 34, "IIb", 1),
        row(2024, "Lamb's lettuce", "Packaged salad", "Retail", 14, "IVb", 10),
        row(2024, "Lamb's lettuce", "Packaged salad", "Retail", 14, "IIa", 3),
        row(2024, "Lamb's lettuce", "Packaged salad", "Retail", 14, "IIb", 1),
        // under the minimum N: listed in the Combinations picker, not plotted
        row(2024, "Seafood", "Crustaceans", "Retail", 5, "IIb", 3),
    ];

    it("plots the serogroups per combination, as for Salmonella", async () => {
        serve(LISTERIA_ROWS);

        renderPage("", LISTERIA);

        expect(
            await screen.findByText(
                "Wild ruminants, Fresh meat, Retail, N = 34"
            )
        ).toBeInTheDocument();
        expect(
            screen.getByText("Lamb's lettuce, Packaged salad, Retail, N = 14")
        ).toBeInTheDocument();
        expect(screen.queryByText(/Seafood/)).not.toBeInTheDocument();
        expect(screen.queryByText("NoChartYet")).not.toBeInTheDocument();
    });

    it("stacks and lists the serogroups in the report's order, not by count", async () => {
        serve(LISTERIA_ROWS);

        renderPage("", LISTERIA);

        await screen.findByText("Wild ruminants, Fresh meat, Retail, N = 34");
        const legend = Array.from(
            document.querySelectorAll(".recharts-legend-item")
        ).map((item) => item.textContent);
        expect(legend).toEqual(["IIa", "IIb", "IIc", "IVa", "IVb"]);
    });

    it("merges a serogroup written with its serotypes into the serogroup, keeping variants apart", async () => {
        // As on zoonotify-dev: some rows name the serotypes after the serogroup.
        serve([
            row(2024, "Wild ruminants", "Fresh meat", "Retail", 20, "IIa", 8),
            row(
                2024,
                "Wild ruminants",
                "Fresh meat",
                "Retail",
                20,
                "IIa (1/2a. 3a)",
                6
            ),
            row(
                2024,
                "Wild ruminants",
                "Fresh meat",
                "Retail",
                20,
                "IVb (4b. 4d. 4e)",
                4
            ),
            row(
                2024,
                "Wild ruminants",
                "Fresh meat",
                "Retail",
                20,
                "IVb-v1",
                2
            ),
        ]);

        renderPage("", LISTERIA);

        // Recharts keeps a measuring copy of the bar labels in the document,
        // so wait on the legend rather than on a label.
        await waitFor(() =>
            expect(
                Array.from(
                    document.querySelectorAll(".recharts-legend-item")
                ).map((item) => item.textContent)
            ).toEqual(["IIa", "IVb", "IVb-v1"])
        );
    });
});

describe("MicrobialTypingPage MRSA clonal group chart (#1956)", () => {
    beforeEach(() => {
        mockedCallApiService.mockReset();
        mockLanguage = "en";
    });

    const MRSA = "?microorganism=MRSA";
    // Ranked by isolates, non CC398 would lead: the legend must not follow that.
    const MRSA_ROWS: TypingResult[] = [
        row(
            2024,
            "Fattening turkeys",
            "Fresh meat",
            "Retail",
            103,
            "non CC398",
            40
        ),
        row(
            2024,
            "Fattening turkeys",
            "Fresh meat",
            "Retail",
            103,
            "CC398 t034",
            30
        ),
        row(
            2024,
            "Fattening turkeys",
            "Fresh meat",
            "Retail",
            103,
            "other CC398",
            18
        ),
        row(
            2024,
            "Fattening turkeys",
            "Fresh meat",
            "Retail",
            103,
            "CC398 t011",
            15
        ),
        row(2024, "Crustaceans", "Seafood", "Retail", 34, "non CC398", 31),
        row(2024, "Crustaceans", "Seafood", "Retail", 34, "other CC398", 2),
        row(2024, "Crustaceans", "Seafood", "Retail", 34, "CC398 t034", 1),
        // under the minimum N: listed in the Combinations picker, not plotted
        row(2024, "Broilers", "Dust", "Farm", 3, "CC398 t034", 3),
    ];

    it("plots the clonal groups per combination, as for Salmonella", async () => {
        serve(MRSA_ROWS);

        renderPage("", MRSA);

        expect(
            await screen.findByText(
                "Fattening turkeys, Fresh meat, Retail, N = 103"
            )
        ).toBeInTheDocument();
        expect(
            screen.getByText("Crustaceans, Seafood, Retail, N = 34")
        ).toBeInTheDocument();
        expect(screen.queryByText(/Broilers/)).not.toBeInTheDocument();
        expect(screen.queryByText("NoChartYet")).not.toBeInTheDocument();
    });

    it.each(["en", "de"])(
        "asks the CMS (%s) for MRSA's clonal groups, not its spa types",
        async (language) => {
            mockLanguage = language;
            serve(MRSA_ROWS);

            renderPage("", MRSA);

            await screen.findByRole("combobox", { name: "SamplingYear" });
            const url = decodeURIComponent(
                mockedCallApiService.mock.calls
                    .map(([called]) => called as string)
                    .find((called) => called.includes("/typing-results")) ?? ""
            );
            // the CMS names it "Methicillin-resistant Staphylococcus aureus
            // (MRSA)" in English and "Methicillin-resistente …" in German
            expect(url).toContain(
                "filters[microorganism][name][$containsi]=MRSA"
            );
            expect(url).toContain(
                "filters[typing][name][$in][0]=MRSA Clonal Complex"
            );
            expect(url).toContain(
                "filters[typing][name][$in][1]=MRSA klonale Gruppe"
            );
        }
    );

    it.each([
        ["en", "other CC398"],
        ["de", "andere CC398"],
    ])(
        "stacks and lists the clonal groups in the report's order (%s), not by count",
        async (language, otherCc398) => {
            mockLanguage = language;
            serve(
                MRSA_ROWS.map((r) =>
                    r.typingSubgroup?.name === "other CC398"
                        ? { ...r, typingSubgroup: { name: otherCc398 } }
                        : r
                )
            );

            renderPage("", MRSA);

            await screen.findByText(
                "Fattening turkeys, Fresh meat, Retail, N = 103"
            );
            const legend = Array.from(
                document.querySelectorAll(".recharts-legend-item")
            ).map((item) => item.textContent);
            expect(legend).toEqual([
                "CC398 t011",
                "CC398 t034",
                otherCc398,
                "non CC398",
            ]);
        }
    );
});

describe("MicrobialTypingPage Enterococcus species chart (#1957)", () => {
    beforeEach(() => {
        mockedCallApiService.mockReset();
        mockLanguage = "en";
    });

    const ENTEROCOCCUS = "?microorganism=Enterococcus%20spp.";
    // Ranked by isolates, E. faecium would lead: the legend must not follow that.
    const ENTEROCOCCUS_ROWS: TypingResult[] = [
        row(
            2024,
            "Calves",
            "Caecal content",
            "Slaughterhouse",
            179,
            "Enterococcus faecium",
            92
        ),
        row(
            2024,
            "Calves",
            "Caecal content",
            "Slaughterhouse",
            179,
            "Enterococcus faecalis",
            87
        ),
        row(
            2024,
            "Fattening pigs",
            "Caecal content",
            "Slaughterhouse",
            74,
            "Enterococcus faecalis",
            33
        ),
        row(
            2024,
            "Fattening pigs",
            "Caecal content",
            "Slaughterhouse",
            74,
            "Enterococcus faecium",
            41
        ),
        // under the minimum N: listed in the Combinations picker, not plotted
        row(
            2024,
            "Broilers",
            "Caecal content",
            "Slaughterhouse",
            4,
            "Enterococcus faecium",
            4
        ),
    ];

    it("plots the species per combination, as for Salmonella", async () => {
        serve(ENTEROCOCCUS_ROWS);

        renderPage("", ENTEROCOCCUS);

        expect(
            await screen.findByText(
                "Calves, Caecal content, Slaughterhouse, N = 179"
            )
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "Fattening pigs, Caecal content, Slaughterhouse, N = 74"
            )
        ).toBeInTheDocument();
        expect(screen.queryByText(/Broilers/)).not.toBeInTheDocument();
        expect(screen.queryByText("NoChartYet")).not.toBeInTheDocument();
    });

    it("stacks and lists the species in the report's order, not by count", async () => {
        serve(ENTEROCOCCUS_ROWS);

        renderPage("", ENTEROCOCCUS);

        await screen.findByText(
            "Calves, Caecal content, Slaughterhouse, N = 179"
        );
        const legend = Array.from(
            document.querySelectorAll(".recharts-legend-item")
        ).map((item) => item.textContent);
        expect(legend).toEqual([
            "Enterococcus faecalis",
            "Enterococcus faecium",
        ]);
    });
});

describe("MicrobialTypingPage STEC serotype chart (#1996)", () => {
    beforeEach(() => {
        mockedCallApiService.mockReset();
        mockLanguage = "en";
    });

    const STEC = "?microorganism=STEC";
    const STEC_ROWS: TypingResult[] = [
        row(
            2025,
            "Fattening calves",
            "Caecum contents",
            "Slaughterhouses",
            106,
            "O55:H12",
            21
        ),
        row(
            2025,
            "Fattening calves",
            "Caecum contents",
            "Slaughterhouses",
            106,
            "O127:H12",
            10
        ),
        row(2025, "Wild boar", "Faeces", "Hunting", 20, "O150:H2", 6),
        // under the minimum N: listed in the Combinations picker, not plotted
        row(2025, "Cattle", "Fresh meat", "Retail", 9, "O2:H25", 9),
    ];

    it("plots the serotypes per combination, as for Salmonella", async () => {
        serve(STEC_ROWS);

        renderPage("", STEC);

        expect(
            await screen.findByText(
                "Fattening calves, Caecum contents, Slaughterhouses, N = 106"
            )
        ).toBeInTheDocument();
        expect(
            screen.getByText("Wild boar, Faeces, Hunting, N = 20")
        ).toBeInTheDocument();
        expect(screen.queryByText(/Cattle/)).not.toBeInTheDocument();
        expect(screen.queryByText("NoChartYet")).not.toBeInTheDocument();
    });

    it.each(["en", "de"])(
        "asks the CMS (%s) for STEC's serotypes",
        async (language) => {
            mockLanguage = language;
            serve(STEC_ROWS);

            renderPage("", STEC);

            await screen.findByRole("combobox", { name: "SamplingYear" });
            const url = decodeURIComponent(
                mockedCallApiService.mock.calls
                    .map(([called]) => called as string)
                    .find((called) => called.includes("/typing-results")) ?? ""
            );
            // the CMS names it "Shigatoxin-producing E. coli (STEC)" in
            // English and "Shigatoxin-bildende E. coli (STEC)" in German
            expect(url).toContain(
                "filters[microorganism][name][$containsi]=STEC"
            );
            expect(url).toContain(
                "filters[typing][name][$in][0]=STEC serotype"
            );
            expect(url).toContain("filters[typing][name][$in][1]=STEC Serotyp");
        }
    );
});
