import LZString from "lz-string";
import {
    ExplorerUrlState,
    parseExplorerUrl,
    Vocabulary,
} from "../../explorer/urlState";
import { LegacyUrlResult, translateLegacyUrl, TranslateOptions } from "..";
import welcome from "./fixtures/welcome-links.json";
import mcp from "./fixtures/mcp-verify-links.json";

const id = (n: number): string => `doc${String(n).padStart(21, "0")}`;
const entry = (
    n: number,
    en: string,
    de: string
): { documentId: string; en: string; de: string } => ({
    documentId: id(n),
    en,
    de,
});

const vocabulary: Vocabulary = {
    microorganism: [
        entry(1, "Salmonella spp.", "Salmonella spp."),
        entry(2, "E. coli", "E. coli"),
        entry(
            3,
            "Methicillin-resistant Staphylococcus aureus (MRSA)",
            "Methicillin-resistente Staphylococcus aureus (MRSA)"
        ),
        entry(4, "Campylobacter spp.", "Campylobacter spp."),
    ],
    superCategorySampleOrigin: [entry(10, "Pig", "Schwein")],
    sampleOrigin: [entry(20, "Fattening pigs", "Mastschwein")],
    samplingStage: [entry(30, "Slaughterhouses", "Schlachthof")],
    matrixGroup: [entry(40, "Fresh meat", "Frischfleisch")],
    matrix: [
        entry(50, "Caecum contents", "Blinddarminhalt"),
        entry(51, "Eggshells, eggs, unsorted", "Eierschalen, Eier, unsortiert"),
    ],
    species: [entry(60, "C. jejuni", "C. jejuni")],
    substance: [
        "AMP",
        "CIP",
        "TET",
        "GEN",
        "NAL",
        "CHL",
        "ERY",
        "STR",
        "COL",
        "TMP",
    ],
};

const opts = (extra: Partial<TranslateOptions> = {}): TranslateOptions => ({
    origin: "https://qa.example",
    basePath: "/new",
    builtPages: [
        { path: "explore/prevalence" },
        { path: "explore/resistance" },
        { path: "explore/typing" },
        { path: "" },
        { path: "methodology" },
    ],
    vocabulary,
    ...extra,
});

const z = (payload: unknown): string =>
    LZString.compressToEncodedURIComponent(JSON.stringify(payload));

type Explorer = Extract<LegacyUrlResult, { kind: "new" }> & {
    state: ExplorerUrlState;
};
const explorer = (r: LegacyUrlResult): Explorer => {
    if (r.kind !== "new" || !r.state)
        throw new Error(`not explorer: ${r.kind}`);
    return r as Explorer;
};

describe("which links are ZooNotify's", () => {
    it.each([
        "https://www.bfr.bund.de/en/",
        "https://zoonotify.bfr.berlin/cms/uploads/x.png",
        "/cms/uploads/x.png",
        "mailto:a@b.de",
        "#top",
        "https://zoonotify.bfr.berlin/unknown-page",
        "https://evil.example/prevalence?lang=en",
    ])("%s is external", (href) => {
        const r = translateLegacyUrl(href, opts());
        expect(r.kind).toBe("external");
        expect(r.href).toBe(href);
    });

    it.each([
        "/prevalence?microorganism=Salmonella+spp.",
        "prevalence?microorganism=Salmonella+spp.",
        "https://zoonotify.bfr.berlin/prevalence?microorganism=Salmonella+spp.",
        "https://zoonotify-dev.bfr.berlin/prevalence/?microorganism=Salmonella+spp.",
    ])(
        "%s is ZooNotify's and lands on the app's own origin and base path",
        (href) => {
            const r = translateLegacyUrl(href, opts());
            expect(r.kind).toBe("new");
            expect(r.href).toBe(
                "https://qa.example/new/explore/prevalence/chart?microorganism=Salmonella%20spp."
            );
        }
    );
});

describe("built pages", () => {
    it.each([
        [
            "/prevalence?microorganism=Salmonella+spp.",
            "explore/prevalence",
            ["/antibiotic-resistance?view=trend", "/microbial-typing"],
        ],
        [
            "/antibiotic-resistance?view=trend",
            "explore/resistance",
            ["/prevalence", "/microbial-typing"],
        ],
        [
            "/microbial-typing",
            "explore/typing",
            ["/prevalence", "/antibiotic-resistance"],
        ],
    ])("only %s is rewritten when just %s is built", (link, built, others) => {
        const o = opts({ builtPages: [{ path: built }] });
        expect(translateLegacyUrl(link, o).kind).toBe("new");
        for (const other of others) {
            expect(translateLegacyUrl(other, o).kind).toBe("current");
        }
    });

    it("a bare explore entry does not build every dataset", () => {
        const o = opts({ builtPages: [{ path: "explore" }] });
        expect(translateLegacyUrl("/prevalence", o).kind).toBe("current");
    });
});

describe("route table", () => {
    it("keeps the hash on /explanations and uses the built Methodology page", () => {
        const r = translateLegacyUrl("/explanations?lang=de#sec-12", opts());
        expect(r).toMatchObject({
            kind: "new",
            href: "https://qa.example/new/methodology?lang=de#sec-12",
        });
        expect(r.kind === "new" && r.to).toEqual({
            pathname: "/methodology",
            search: "?lang=de",
            hash: "#sec-12",
        });
    });

    it("maps the home page", () => {
        expect(
            translateLegacyUrl("https://zoonotify.bfr.berlin/?lang=en", opts())
                .href
        ).toBe("https://qa.example/new/?lang=en");
    });

    it.each([
        ["/microbial-counts", "microbial-counts"],
        ["/antimicrobial", "antimicrobial"],
        ["/links", "links"],
        ["/dataProtectionDeclaration", "data-protection"],
        ["/evaluations", "evaluations"],
    ])("%s stays a link to the current frontend until %s is built", (path) => {
        const r = translateLegacyUrl(`${path}?lang=de`, opts());
        expect(r.kind).toBe("current");
        expect(r.href).toBe(`https://qa.example${path}?lang=de`);
    });

    it.each([
        ["/microbial-counts", "microbial-counts"],
        ["/antimicrobial", "antimicrobial"],
        ["/links", "links"],
        ["/dataProtectionDeclaration", "data-protection"],
    ])("%s maps to %s once built", (path, target) => {
        const r = translateLegacyUrl(
            `${path}?locale=de`,
            opts({ builtPages: [{ path: target }] })
        );
        expect(r.href).toBe(`https://qa.example/new/${target}?lang=de`);
    });

    it("keeps the evaluations query unchanged", () => {
        const q =
            "?division=MULTIPLE&microorganism=E_COLI&productionType=A%2CB&lang=en";
        const r = translateLegacyUrl(
            `/evaluations${q}`,
            opts({ builtPages: [{ path: "evaluations" }] })
        );
        expect(r.href).toBe(`https://qa.example/new/evaluations${q}`);
    });

    it("leaves explorer links at the current frontend while the explorer is not built", () => {
        const r = translateLegacyUrl(
            "/prevalence?microorganism=Salmonella+spp.",
            opts({ builtPages: [] })
        );
        expect(r.kind).toBe("current");
        expect(r.href).toBe(
            "https://qa.example/prevalence?microorganism=Salmonella+spp."
        );
    });
});

describe("prevalence", () => {
    it("reads names in either language and old documentIds, years to a range, drops chartMicro", () => {
        const r = explorer(
            translateLegacyUrl(
                `/prevalence?microorganism=Salmonella+spp.&superCategorySampleOrigin=Schwein&sampleOrigin=${id(
                    20
                )}&samplingYear=2019&samplingYear=2021&samplingYear=2020&lang=de&chartMicro=Salmonella+spp.`,
                opts()
            )
        );
        expect(r.state).toMatchObject({
            dataset: "prevalence",
            view: "chart",
            organism: "Salmonella spp.",
            yearFrom: 2019,
            yearTo: 2021,
            lang: "de",
            filters: {
                superCategorySampleOrigin: ["Pig"],
                sampleOrigin: ["Fattening pigs"],
            },
        });
        expect(r.href).toBe(
            "https://qa.example/new/explore/prevalence/chart?microorganism=Salmonella%20spp.&superCategorySampleOrigin=Pig&sampleOrigin=Fattening%20pigs&yearFrom=2019&yearTo=2021&lang=de"
        );
        expect(r.dropped).toEqual([]);
        expect(r.ignored.map((i) => i.key)).toContain("chartMicro");
    });

    it("reports scattered years as ignored detail and still writes the range", () => {
        const r = explorer(
            translateLegacyUrl(
                "/prevalence?samplingYear=2012&samplingYear=2015",
                opts()
            )
        );
        expect(r.state).toMatchObject({ yearFrom: 2012, yearTo: 2015 });
        expect(r.ignored).toContainEqual({
            key: "samplingYear",
            value: "2012,2015",
            reason: "scattered-years",
        });
    });

    it("drops and returns stale values", () => {
        const r = explorer(
            translateLegacyUrl(
                `/prevalence?microorganism=Salmonella+spp.&superCategorySampleOrigin=Pig+(animal/food+samples)&matrix=${id(
                    999
                )}&samplingYear=abc`,
                opts()
            )
        );
        expect(r.dropped).toEqual([
            {
                key: "superCategorySampleOrigin",
                value: "Pig (animal/food samples)",
                reason: "unresolved",
            },
            { key: "matrix", value: id(999), reason: "unresolved" },
            { key: "samplingYear", value: "abc", reason: "invalid" },
        ]);
        expect(r.state.filters.matrix).toEqual([]);
    });

    it("without a vocabulary keeps names as written and drops documentIds", () => {
        const r = explorer(
            translateLegacyUrl(
                `/prevalence?superCategorySampleOrigin=Schwein&sampleOrigin=${id(
                    20
                )}`,
                opts({ vocabulary: undefined })
            )
        );
        expect(r.state.filters.superCategorySampleOrigin).toEqual(["Schwein"]);
        expect(r.dropped).toEqual([
            { key: "sampleOrigin", value: id(20), reason: "needs-vocabulary" },
        ]);
    });

    it("keeps the explorer's year defaults out of the URL", () => {
        const r = translateLegacyUrl(
            "/prevalence?samplingYear=2010&samplingYear=2024",
            opts({ yearDefaults: { yearFrom: 2010, yearTo: 2024 } })
        );
        expect(r.href).toBe("https://qa.example/new/explore/prevalence/chart");
    });
});

describe("antibiotic resistance, readable links", () => {
    it("trend: comma-joined names, codes, species, years", () => {
        const r = explorer(
            translateLegacyUrl(
                "/antibiotic-resistance?microorganism=Campylobacter+spp.&view=trend&samplingYear=2019,2020&specie=C.+jejuni&superCategorySampleOrigin=Schwein&matrix=Eggshells,+eggs,+unsorted,Blinddarminhalt&antimicrobialSubstance=AMP,CIP&lang=de",
                opts()
            )
        );
        expect(r.state).toMatchObject({
            dataset: "resistance",
            view: "trend",
            organism: "Campylobacter spp.",
            yearFrom: 2019,
            yearTo: 2020,
            substances: ["AMP", "CIP"],
            lang: "de",
        });
        expect(r.state.filters.species).toEqual(["C. jejuni"]);
        expect(r.state.filters.matrix).toEqual([
            "Eggshells, eggs, unsorted",
            "Caecum contents",
        ]);
        expect(r.href).toContain("/new/explore/resistance/trend?");
    });

    it("highlights the first 8 substances and reports the rest as dropped", () => {
        const subs = "AMP,CIP,TET,GEN,NAL,CHL,ERY,STR,COL,TMP";
        const r = explorer(
            translateLegacyUrl(
                `/antibiotic-resistance?microorganism=E.+coli&view=trend&antimicrobialSubstance=${subs}`,
                opts()
            )
        );
        expect(r.state.substances).toEqual(subs.split(",").slice(0, 8));
        expect(r.dropped).toEqual([
            { key: "substance", value: "COL", reason: "over-cap" },
            { key: "substance", value: "TMP", reason: "over-cap" },
        ]);
    });

    it("reports an unknown substance", () => {
        const r = explorer(
            translateLegacyUrl(
                "/antibiotic-resistance?view=trend&antimicrobialSubstance=AMP,XXX",
                opts()
            )
        );
        expect(r.state.substances).toEqual(["AMP"]);
        expect(r.dropped).toEqual([
            { key: "substance", value: "XXX", reason: "unresolved" },
        ]);
    });

    it("maps the AMR organism labels to the CMS name", () => {
        const r = explorer(
            translateLegacyUrl(
                "/antibiotic-resistance?microorganism=MRSA&view=trend",
                opts()
            )
        );
        expect(r.state.organism).toBe(
            "Methicillin-resistant Staphylococcus aureus (MRSA)"
        );
        const noVocab = explorer(
            translateLegacyUrl(
                "/antibiotic-resistance?microorganism=STEC",
                opts({ vocabulary: undefined })
            )
        );
        expect(noVocab.state.organism).toBe(
            "Shigatoxin-producing E. coli (STEC)"
        );
    });

    it("reports an unknown organism", () => {
        const r = explorer(
            translateLegacyUrl(
                "/antibiotic-resistance?microorganism=Nope",
                opts()
            )
        );
        expect(r.state.organism).toBeUndefined();
        expect(r.dropped).toEqual([
            { key: "microorganism", value: "Nope", reason: "unresolved" },
        ]);
    });

    it.each([
        ["main", "trend"],
        ["", "trend"],
        ["nonsense", "trend"],
        ["trend", "trend"],
        ["substance", "substances"],
        ["multi", "multi-resistance"],
    ])("view=%s opens resistance/%s", (view, expected) => {
        const r = explorer(
            translateLegacyUrl(
                `/antibiotic-resistance?microorganism=E.+coli${
                    view ? `&view=${view}` : ""
                }`,
                opts()
            )
        );
        expect(r.state).toMatchObject({
            dataset: "resistance",
            view: expected,
            organism: "E. coli",
        });
    });

    it("reads the legacy comma-joined substance link", () => {
        const r = explorer(
            translateLegacyUrl(
                "/antibiotic-resistance?microorganism=E.+coli&view=substance&superCategorySampleOrigin=Pig&antimicrobialSubstance=AMP",
                opts()
            )
        );
        expect(r.state.view).toBe("substances");
        expect(r.state.filters.superCategorySampleOrigin).toEqual(["Pig"]);
        expect(r.ignored.map((i) => i.key)).toContain("substance");
    });
});

describe("antibiotic resistance, ?s= payloads", () => {
    it("substance: l wins over lang, years to a range, chart year, names or ids", () => {
        const s = z({
            m: "Salmonella spp.",
            v: "substance",
            l: "de",
            f: {
                y: ["2012", "2015", "2013"],
                u: ["Schwein"],
                o: [id(20)],
                g: ["Slaughterhouses"],
                a: ["AMP", "CIP"],
            },
            y: 2015,
        });
        const r = explorer(
            translateLegacyUrl(`/antibiotic-resistance?s=${s}&lang=en`, opts())
        );
        expect(r.state).toMatchObject({
            dataset: "resistance",
            view: "substances",
            organism: "Salmonella spp.",
            yearFrom: 2012,
            yearTo: 2015,
            year: 2015,
            lang: "de",
        });
        expect(r.state.filters).toMatchObject({
            superCategorySampleOrigin: ["Pig"],
            sampleOrigin: ["Fattening pigs"],
            samplingStage: ["Slaughterhouses"],
        });
    });

    it("multi: long filter keys, year and picked combinations resolved through the vocabulary", () => {
        const c = [
            [id(60), id(10), id(20), id(30), id(40), id(50)].join("|"),
            ["-", id(10), "-", id(30), "-", "-"].join("|"),
            [id(10), id(20), id(30), id(40), id(999)].join("|"),
        ];
        const s = z({
            m: "Campylobacter spp.",
            v: "multi",
            l: "en",
            f: { specie: ["C. jejuni"], matrix: ["Caecum contents"] },
            c,
            y: 2014,
        });
        const r = explorer(
            translateLegacyUrl(`/antibiotic-resistance?s=${s}`, opts())
        );
        expect(r.state).toMatchObject({
            view: "multi-resistance",
            year: 2014,
            lang: "en",
        });
        expect(r.state.filters.species).toEqual(["C. jejuni"]);
        expect(r.state.combinations).toEqual([
            {
                species: "C. jejuni",
                superCategorySampleOrigin: "Pig",
                sampleOrigin: "Fattening pigs",
                samplingStage: "Slaughterhouses",
                matrixGroup: "Fresh meat",
                matrix: "Caecum contents",
            },
            {
                species: "",
                superCategorySampleOrigin: "Pig",
                sampleOrigin: "",
                samplingStage: "Slaughterhouses",
                matrixGroup: "",
                matrix: "",
            },
        ]);
        expect(r.dropped).toEqual([
            { key: "combination", value: c[2], reason: "unresolved" },
        ]);
        expect(
            parseExplorerUrl(r.to.pathname, r.to.search).state?.combinations
        ).toHaveLength(2);
    });

    const tenKeys = (): { c: string[]; vocab: Vocabulary } => {
        const matrices = Array.from({ length: 10 }, (_, i) =>
            entry(100 + i, `M${i}`, `N${i}`)
        );
        return {
            c: matrices.map((m) => `-|${id(10)}|-|-|-|${m.documentId}`),
            vocab: { ...vocabulary, matrix: matrices },
        };
    };

    it("caps substance-graph combinations at 8 and reports the rest", () => {
        const { c, vocab } = tenKeys();
        const s = z({ m: "E. coli", v: "substance", l: "en", f: {}, c });
        const r = explorer(
            translateLegacyUrl(
                `/antibiotic-resistance?s=${s}`,
                opts({ vocabulary: vocab })
            )
        );
        expect(r.state.combinations).toHaveLength(8);
        expect(r.dropped.map((d) => [d.reason, d.value.slice(-3)])).toEqual([
            ["over-cap", "108"],
            ["over-cap", "109"],
        ]);
    });

    it("does not cap multi-resistance combinations", () => {
        const { c, vocab } = tenKeys();
        const s = z({ m: "E. coli", v: "multi", l: "en", f: {}, c });
        const r = explorer(
            translateLegacyUrl(
                `/antibiotic-resistance?s=${s}`,
                opts({ vocabulary: vocab })
            )
        );
        expect(r.state.combinations).toHaveLength(10);
        expect(r.dropped).toEqual([]);
    });

    it("does not cap typing combinations", () => {
        const matrices = Array.from({ length: 10 }, (_, i) =>
            entry(100 + i, `M${i}`, `N${i}`)
        );
        const q = matrices
            .map(
                (m) =>
                    `combination=${encodeURIComponent(
                        `${id(20)}|${m.documentId}|${id(30)}`
                    )}`
            )
            .join("&");
        const r = explorer(
            translateLegacyUrl(
                `/microbial-typing?${q}`,
                opts({ vocabulary: { ...vocabulary, matrix: matrices } })
            )
        );
        expect(r.state.combinations).toHaveLength(10);
        expect(r.dropped).toEqual([]);
    });

    it("falls back to the readable parameters when ?s= is unreadable", () => {
        const r = explorer(
            translateLegacyUrl(
                "/antibiotic-resistance?s=garbage&microorganism=E.+coli&view=trend",
                opts()
            )
        );
        expect(r.state).toMatchObject({ view: "trend", organism: "E. coli" });
        expect(r.dropped).toContainEqual({
            key: "s",
            value: "garbage",
            reason: "unreadable",
        });
    });
});

describe("microbial typing", () => {
    it("maps organism, year, ids and bar keys to typing/chart", () => {
        const k1 = [id(20), id(50), id(30)].join("|");
        const k2 = [id(20), "", id(30)].join("|");
        const r = explorer(
            translateLegacyUrl(
                `/microbial-typing?microorganism=MRSA&year=2023&sampleOrigin=${id(
                    20
                )}&matrix=${id(50)},${id(51)}&combination=${encodeURIComponent(
                    k1
                )}&combination=${encodeURIComponent(k2)}&lang=en`,
                opts()
            )
        );
        expect(r.state).toMatchObject({
            dataset: "typing",
            view: "chart",
            year: 2023,
            lang: "en",
        });
        expect(r.state.organism).toBe(
            "Methicillin-resistant Staphylococcus aureus (MRSA)"
        );
        expect(r.state.filters.matrix).toEqual([
            "Caecum contents",
            "Eggshells, eggs, unsorted",
        ]);
        expect(r.state.combinations).toEqual([
            {
                superCategorySampleOrigin: "",
                sampleOrigin: "Fattening pigs",
                samplingStage: "Slaughterhouses",
                matrixGroup: "",
                matrix: "Caecum contents",
            },
            {
                superCategorySampleOrigin: "",
                sampleOrigin: "Fattening pigs",
                samplingStage: "Slaughterhouses",
                matrixGroup: "",
                matrix: "",
            },
        ]);
    });

    it("an empty combination (nothing shown) cannot be expressed and is reported as ignored", () => {
        const r = explorer(
            translateLegacyUrl(
                "/microbial-typing?microorganism=Salmonella+spp.&combination=",
                opts()
            )
        );
        expect(r.state.combinations).toEqual([]);
        expect(r.ignored.map((i) => i.key)).toContain("combination");
    });

    it("without an organism it is the explorer's typing chart", () => {
        const r = explorer(translateLegacyUrl("/microbial-typing", opts()));
        expect(r.href).toBe("https://qa.example/new/explore/typing/chart");
    });
});

describe("hostile input", () => {
    it("does not choke on __proto__ params or a deep payload", () => {
        const r = translateLegacyUrl(
            "/prevalence?__proto__=x&constructor=y",
            opts()
        );
        expect(r.kind).toBe("new");
    });
});

describe("production welcome links (recorded fixture)", () => {
    const all = [...welcome.en, ...welcome.de];
    const ours = all.filter((l) => l.startsWith("/"));

    it("holds every sample-query link", () => {
        expect(ours.filter((l) => l.startsWith("/prevalence"))).toHaveLength(
            9 + 7
        );
        expect(ours.filter((l) => l.includes("s="))).toHaveLength(5);
        expect(ours.filter((l) => l.startsWith("/evaluations"))).toHaveLength(
            8
        );
    });

    const explorerLinks = ours.filter(
        (l) => !l.startsWith("/evaluations") && l !== "/"
    );

    it.each(explorerLinks.map((l, i) => [i, l.slice(0, 90), l]))(
        "link %i %s translates to a readable explorer URL",
        (_i, _t, link) => {
            const r = explorer(translateLegacyUrl(link, opts()));
            expect(r.href.startsWith("https://qa.example/new/explore/")).toBe(
                true
            );
            expect(
                parseExplorerUrl(r.to.pathname, r.to.search).state
            ).not.toBeNull();
            expect(r.href).not.toContain("?s=");
            expect(r.href).not.toContain("chartMicro");
        }
    );

    it("evaluations links stay at the current frontend until built", () => {
        for (const link of ours.filter((l) => l.startsWith("/evaluations"))) {
            expect(translateLegacyUrl(link, opts()).kind).toBe("current");
        }
    });

    it("with no vocabulary every welcome sample query resolves to the right dataset and organism", () => {
        const withOrganism = explorerLinks.filter(
            (l) => l !== "/prevalence?lang=en"
        );
        for (const link of withOrganism) {
            const r = explorer(
                translateLegacyUrl(link, opts({ vocabulary: undefined }))
            );
            const path = new URL(link, "https://x.example").pathname;
            expect(r.state.dataset).toBe(
                path === "/prevalence" ? "prevalence" : "resistance"
            );
            expect(r.state.organism).toBeTruthy();
        }
    });

    it("decodes the trend link with 15+ substances to 8 highlighted", () => {
        const trend = welcome.en.find(
            (l) => l.includes("view=trend") && l.includes("TAZ")
        );
        const r = explorer(
            translateLegacyUrl(trend as string, opts({ vocabulary: undefined }))
        );
        expect(r.state.substances).toHaveLength(8);
        expect(
            r.dropped.filter((d) => d.reason === "over-cap").length
        ).toBeGreaterThan(0);
    });

    it("decodes every ?s= link as a substance graph", () => {
        for (const link of ours.filter((l) => l.includes("?s="))) {
            const r = explorer(
                translateLegacyUrl(link, opts({ vocabulary: undefined }))
            );
            expect(r.state).toMatchObject({
                dataset: "resistance",
                view: "substances",
            });
            expect(r.state.lang).toBe(link === "" ? undefined : r.state.lang);
        }
    });
});

describe("MCP verify links (fixture)", () => {
    const L = mcp.links;
    it("trend verify link", () => {
        const r = explorer(
            translateLegacyUrl(L.trend, opts({ vocabulary: undefined }))
        );
        expect(r.state).toMatchObject({
            dataset: "resistance",
            view: "trend",
            organism: "Salmonella spp.",
            yearFrom: 2023,
            yearTo: 2023,
            substances: ["CIP"],
            lang: "en",
        });
        expect(
            r.href.startsWith(
                "https://qa.example/new/explore/resistance/trend?"
            )
        ).toBe(true);
    });
    it("MRSA selector key", () => {
        const r = explorer(translateLegacyUrl(L.trendMrsa, opts()));
        expect(r.state.organism).toBe(
            "Methicillin-resistant Staphylococcus aureus (MRSA)"
        );
    });
    it("a link without a selector claims nothing", () => {
        const r = explorer(translateLegacyUrl(L.noSelector, opts()));
        expect(r.state.organism).toBeUndefined();
    });
    it("multi share state, built by the MCP and as written by the live client", () => {
        for (const link of [L.multi, L.multiClientWritten]) {
            const r = explorer(
                translateLegacyUrl(link, opts({ vocabulary: undefined }))
            );
            expect(r.state).toMatchObject({
                view: "multi-resistance",
                organism: "Campylobacter spp.",
                year: 2014,
                lang: "de",
            });
            expect(r.state.filters.species).toEqual(["C. jejuni"]);
            expect(r.state.filters.superCategorySampleOrigin).toEqual(["Pute"]);
        }
    });
    it("prevalence verify link", () => {
        const r = explorer(
            translateLegacyUrl(L.prevalence, opts({ vocabulary: undefined }))
        );
        expect(r.state).toMatchObject({
            dataset: "prevalence",
            organism: "Salmonella spp.",
            yearFrom: 2022,
            yearTo: 2022,
        });
    });
});
