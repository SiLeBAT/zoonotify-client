import {
    buildExplorerUrl,
    Combination,
    Dataset,
    ExplorerUrl,
    ParsedExplorerUrl,
    View,
    COMPRESSION_THRESHOLD,
    defaultView,
    emptyExplorerState,
    ExplorerUrlState,
    historyActionFor,
    parseExplorerUrl,
    resolveAgainstVocabulary,
    Vocabulary,
    displayName,
    englishName,
    displayCombination,
} from "..";

const split = (href: string): [string, string] => {
    const i = href.indexOf("?");
    return i < 0 ? [href, ""] : [href.slice(0, i), href.slice(i)];
};
const roundTrip = (
    state: ExplorerUrlState
): {
    url: ExplorerUrl;
    parsed: ParsedExplorerUrl;
} => {
    const url = buildExplorerUrl(state);
    const [path, search] = split(url.href);
    return { url, parsed: parseExplorerUrl(path, search) };
};
const base = (
    dataset: Dataset,
    view: View,
    extra: Partial<ExplorerUrlState> = {}
): ExplorerUrlState => ({
    ...emptyExplorerState(dataset, view),
    ...extra,
});
const combo = (...p: string[]): Combination => ({
    superCategorySampleOrigin: p[0] ?? "",
    sampleOrigin: p[1] ?? "",
    samplingStage: p[2] ?? "",
    matrixGroup: p[3] ?? "",
    matrix: p[4] ?? "",
});

describe("paths", () => {
    it.each([
        ["prevalence", "chart"],
        ["prevalence", "table"],
        ["resistance", "trend"],
        ["resistance", "substances"],
        ["resistance", "multi-resistance"],
        ["resistance", "table"],
        ["typing", "chart"],
        ["typing", "table"],
    ])("round trips %s/%s", (dataset, view) => {
        const { url, parsed } = roundTrip(base(dataset, view, { lang: "en" }));
        expect(url.pathname).toBe(`/explore/${dataset}/${view}`);
        expect(parsed.problems).toEqual([]);
        expect(parsed.state).toEqual(base(dataset, view, { lang: "en" }));
    });

    it("gives the first view when the path has none", () => {
        expect(parseExplorerUrl("/explore/prevalence", "").state?.view).toBe(
            "chart"
        );
        expect(parseExplorerUrl("/explore/resistance/", "").state?.view).toBe(
            "trend"
        );
        expect(defaultView("typing")).toBe("chart");
    });

    it("reports an unknown dataset or view instead of guessing", () => {
        const a = parseExplorerUrl("/explore/nope/chart", "");
        expect(a.state).toBeNull();
        expect(a.problems).toEqual([
            { kind: "unknown-dataset", value: "nope" },
        ]);
        const b = parseExplorerUrl("/explore/typing/trend", "");
        expect(b.state).toBeNull();
        expect(b.problems).toEqual([
            { kind: "unknown-view", value: "trend", dataset: "typing" },
        ]);
        const c = parseExplorerUrl("/prevalence", "");
        expect(c.state).toBeNull();
        expect(c.problems).toEqual([
            { kind: "not-explorer-path", value: "/prevalence" },
        ]);
    });
});

describe("filters", () => {
    it("repeats each value and never comma-joins", () => {
        const state = base("prevalence", "chart", {
            organism: "Salmonella spp.",
            filters: {
                ...emptyExplorerState("prevalence", "chart").filters,
                matrix: ["Eggshells, eggs, unsorted", "Caecal content"],
                sampleOrigin: ["Broilers"],
            },
        });
        const { url, parsed } = roundTrip(state);
        expect(url.search).toBe(
            "?microorganism=Salmonella%20spp.&sampleOrigin=Broilers" +
                "&matrix=Eggshells%2C%20eggs%2C%20unsorted&matrix=Caecal%20content"
        );
        expect(parsed.state).toEqual(state);
    });

    it("writes parameters in a stable order whatever the input order", () => {
        const a = buildExplorerUrl(
            base("resistance", "trend", {
                lang: "de",
                yearTo: 2022,
                yearFrom: 2020,
                filters: {
                    ...emptyExplorerState("resistance", "trend").filters,
                    species: ["Pigs"],
                    matrix: ["M"],
                },
                organism: "O",
            })
        );
        expect(a.search).toBe(
            "?microorganism=O&matrix=M&species=Pigs&yearFrom=2020&yearTo=2022&lang=de"
        );
    });

    it("reads non-canonical input: plus signs, unknown keys, duplicates, legacy locale", () => {
        const { state, problems } = parseExplorerUrl(
            "/explore/prevalence/chart",
            "?microorganism=Salmonella+spp.&matrix=A&matrix=A&junk=1&locale=de"
        );
        expect(problems).toEqual([]);
        expect(state?.organism).toBe("Salmonella spp.");
        expect(state?.filters.matrix).toEqual(["A"]);
        expect(state?.lang).toBe("de");
    });

    it("is safe against __proto__ keys", () => {
        const { state } = parseExplorerUrl(
            "/explore/prevalence/chart",
            "?__proto__=x&constructor=y"
        );
        expect(state?.filters).toEqual(
            emptyExplorerState("prevalence", "chart").filters
        );
    });
});

describe("years", () => {
    it("writes a single year as the same value in both", () => {
        const { url, parsed } = roundTrip(
            base("prevalence", "chart", { yearFrom: 2021, yearTo: 2021 })
        );
        expect(url.search).toBe("?yearFrom=2021&yearTo=2021");
        expect(parsed.state).toMatchObject({ yearFrom: 2021, yearTo: 2021 });
    });

    it("leaves the default range out", () => {
        const url = buildExplorerUrl(
            base("prevalence", "chart", { yearFrom: 2010, yearTo: 2023 }),
            {
                defaults: { yearFrom: 2010, yearTo: 2023 },
            }
        );
        expect(url.search).toBe("");
        const partial = buildExplorerUrl(
            base("prevalence", "chart", { yearFrom: 2012, yearTo: 2023 }),
            {
                defaults: { yearFrom: 2010, yearTo: 2023 },
            }
        );
        expect(partial.search).toBe("?yearFrom=2012");
    });

    it("reports a bad year and an inverted range", () => {
        const a = parseExplorerUrl(
            "/explore/prevalence/chart",
            "?yearFrom=abc&yearTo=2020"
        );
        expect(a.problems).toEqual([
            { kind: "invalid-value", key: "yearFrom", value: "abc" },
        ]);
        expect(a.state?.yearFrom).toBeUndefined();
        const b = parseExplorerUrl(
            "/explore/prevalence/chart",
            "?yearFrom=2022&yearTo=2020"
        );
        expect(b.problems).toEqual([
            { kind: "inverted-year-range", yearFrom: 2022, yearTo: 2020 },
        ]);
        expect(b.state).toMatchObject({ yearFrom: 2020, yearTo: 2022 });
    });
});

describe("picks", () => {
    it("writes combinations with ~ and - for an empty dimension, in the link round trip", () => {
        const state = base("prevalence", "chart", {
            combinations: [
                combo(
                    "Chicken",
                    "Broilers",
                    "Slaughterhouse",
                    "Caecum",
                    "Caecal content"
                ),
                combo("Pigs", "", "Farm", "", "Feces"),
            ],
        });
        const { url, parsed } = roundTrip(state);
        expect(url.search).toBe(
            "?combination=Chicken~Broilers~Slaughterhouse~Caecum~Caecal%20content&combination=Pigs~-~Farm~-~Feces"
        );
        expect(parsed.state).toEqual(state);
    });

    it("includes species only where the combination has one", () => {
        const withSpecies = {
            species: "Pigs",
            ...combo("A", "B", "C", "D", "E"),
        };
        const state = base("resistance", "substances", {
            combinations: [withSpecies],
            year: 2021,
        });
        const { url, parsed } = roundTrip(state);
        expect(url.search).toBe("?combination=Pigs~A~B~C~D~E&year=2021");
        expect(parsed.state?.combinations[0]).toEqual(withSpecies);
        const noSpecies = parseExplorerUrl(
            "/explore/resistance/substances",
            "?combination=A~B~C~D~E"
        );
        expect(noSpecies.state?.combinations[0].species).toBeUndefined();
    });

    it("reports a combination with the wrong number of parts", () => {
        const r = parseExplorerUrl("/explore/typing/chart", "?combination=A~B");
        expect(r.state?.combinations).toEqual([]);
        expect(r.problems).toEqual([
            { kind: "invalid-value", key: "combination", value: "A~B" },
        ]);
    });

    it("refuses to write a name that contains ~", () => {
        expect(() =>
            buildExplorerUrl(
                base("prevalence", "chart", {
                    combinations: [combo("A~B", "", "", "", "")],
                })
            )
        ).toThrow(/~/);
    });

    it("round trips substances (trend) and year (substances view)", () => {
        const trend = base("resistance", "trend", {
            substances: ["AMP", "CIP"],
        });
        const a = roundTrip(trend);
        expect(a.url.search).toBe("?substance=AMP&substance=CIP");
        expect(a.parsed.state).toEqual(trend);
        const subs = base("resistance", "substances", { year: 2020 });
        const b = roundTrip(subs);
        expect(b.url.search).toBe("?year=2020");
        expect(b.parsed.state).toEqual(subs);
    });

    it("writes only the picks the open view uses", () => {
        const all = {
            combinations: [combo("A", "B", "C", "D", "E")],
            substances: ["AMP"],
            year: 2020,
        };
        expect(buildExplorerUrl(base("prevalence", "table", all)).search).toBe(
            ""
        );
        expect(buildExplorerUrl(base("prevalence", "chart", all)).search).toBe(
            "?combination=A~B~C~D~E"
        );
        expect(buildExplorerUrl(base("resistance", "trend", all)).search).toBe(
            "?combination=A~B~C~D~E&substance=AMP"
        );
        expect(
            buildExplorerUrl(base("resistance", "substances", all)).search
        ).toBe("?combination=A~B~C~D~E&year=2020");
    });

    it("writes the shorter of combination and hideCombination for views that draw everything", () => {
        const shown = [
            combo("A", "B", "C", "D", "E"),
            combo("A", "B", "C", "D", "F"),
            combo("A", "B", "C", "D", "G"),
        ];
        const hidden = [combo("A", "B", "C", "D", "H")];
        const hideWins = buildExplorerUrl(
            base("resistance", "multi-resistance", {
                combinations: shown,
                hiddenCombinations: hidden,
            })
        );
        expect(hideWins.search).toBe("?hideCombination=A~B~C~D~H");
        const showWins = buildExplorerUrl(
            base("typing", "chart", {
                combinations: hidden,
                hiddenCombinations: shown,
            })
        );
        expect(showWins.search).toBe("?combination=A~B~C~D~H");
        const tie = buildExplorerUrl(
            base("typing", "chart", {
                combinations: hidden,
                hiddenCombinations: hidden,
            })
        );
        expect(tie.search).toBe("?combination=A~B~C~D~H");
    });

    it("keeps only the one that exists, and reads hideCombination back", () => {
        const hidden = [combo("A", "B", "C", "D", "H")];
        const { url, parsed } = roundTrip(
            base("typing", "chart", { hiddenCombinations: hidden })
        );
        expect(url.search).toBe("?hideCombination=A~B~C~D~H");
        expect(parsed.state?.hiddenCombinations).toEqual(hidden);
        expect(parsed.state?.combinations).toEqual([]);
    });
});

describe("defaults", () => {
    it("writes nothing for an empty state but the path", () => {
        expect(buildExplorerUrl(base("typing", "table")).href).toBe(
            "/explore/typing/table"
        );
    });
    it("leaves lang out when not set", () => {
        expect(
            buildExplorerUrl(base("typing", "table", { lang: "en" })).search
        ).toBe("?lang=en");
    });
});

describe("compression", () => {
    const manyCombos = (n: number): Combination[] =>
        Array.from({ length: n }, (_, i) =>
            combo(
                "Chicken meat",
                "Broilers",
                "Slaughterhouse " + i,
                "Caecum",
                "Caecal content " + i
            )
        );

    it("stays readable at or below the threshold and switches above", () => {
        const small = buildExplorerUrl(
            base("typing", "chart", { combinations: manyCombos(3), lang: "de" })
        );
        expect(small.compressed).toBe(false);
        expect(small.href.length).toBeLessThanOrEqual(COMPRESSION_THRESHOLD);

        const big = buildExplorerUrl(
            base("typing", "chart", {
                combinations: manyCombos(60),
                lang: "de",
            })
        );
        expect(big.compressed).toBe(true);
        expect(big.search).toMatch(/^\?z=[A-Za-z0-9+\-$]+&lang=de$/);
        expect(big.href.length).toBeLessThan(COMPRESSION_THRESHOLD);
        expect(big.search).not.toContain("combination");
    });

    it("switches exactly when the readable URL passes 2000 characters", () => {
        const make = (len: number): ExplorerUrlState => {
            const pad = "x".repeat(len);
            return base("prevalence", "chart", { organism: pad });
        };
        const prefix = "/explore/prevalence/chart?microorganism=".length;
        expect(
            buildExplorerUrl(make(COMPRESSION_THRESHOLD - prefix)).compressed
        ).toBe(false);
        expect(
            buildExplorerUrl(make(COMPRESSION_THRESHOLD - prefix + 1))
                .compressed
        ).toBe(true);
    });

    it("reads ?z= back to the same state as the readable form", () => {
        const state = base("typing", "chart", {
            organism: "Salmonella spp.",
            combinations: manyCombos(60),
            year: 2022,
            lang: "en",
            filters: {
                ...emptyExplorerState("typing", "chart").filters,
                matrix: ["Eggshells, eggs, unsorted"],
            },
        });
        const { url, parsed } = roundTrip(state);
        expect(url.compressed).toBe(true);
        expect(parsed.problems).toEqual([]);
        expect(parsed.state).toEqual(state);
        const readable = buildExplorerUrl(state, { threshold: Infinity });
        expect(readable.compressed).toBe(false);
        const [p, s] = split(readable.href);
        expect(parseExplorerUrl(p, s).state).toEqual(parsed.state);
    });

    it("ignores readable parameters next to z, except lang, and reports a broken z", () => {
        const z = buildExplorerUrl(
            base("typing", "chart", {
                year: 2022,
                combinations: manyCombos(60),
            })
        ).search.slice(3);
        const r = parseExplorerUrl(
            "/explore/typing/chart",
            `?matrix=Other&z=${z}&lang=de`
        );
        expect(r.state?.filters.matrix).toEqual([]);
        expect(r.state?.lang).toBe("de");
        const bad = parseExplorerUrl("/explore/typing/chart", "?z=%%%&lang=en");
        expect(bad.problems).toEqual([{ kind: "unreadable-z" }]);
        expect(bad.state).toMatchObject({
            dataset: "typing",
            view: "chart",
            lang: "en",
        });
    });

    it("never writes the old ?s= and reports one it reads", () => {
        expect(
            buildExplorerUrl(
                base("resistance", "substances", {
                    combinations: manyCombos(60),
                })
            ).search
        ).not.toMatch(/[?&]s=/);
        expect(
            parseExplorerUrl("/explore/resistance/substances", "?s=abc")
                .problems
        ).toEqual([{ kind: "legacy-payload" }]);
    });
});

describe("vocabulary", () => {
    const vocab: Vocabulary = {
        microorganism: [
            { documentId: "m1", en: "Salmonella spp.", de: "Salmonella spp." },
        ],
        matrix: [
            { documentId: "x1", en: "Caecal content", de: "Blinddarminhalt" },
            {
                documentId: "x2",
                en: "Eggshells, eggs, unsorted",
                de: "Eierschalen, Eier, unsortiert",
            },
        ],
        sampleOrigin: [
            { documentId: "o1", en: "Broilers", de: "Masthähnchen" },
        ],
        superCategorySampleOrigin: [
            { documentId: "s1", en: "Chicken", de: "Huhn" },
        ],
        samplingStage: [
            { documentId: "g1", en: "Slaughterhouse", de: "Schlachthof" },
        ],
        matrixGroup: [{ documentId: "G1", en: "Caecum", de: "Blinddarm" }],
        species: [{ documentId: "p1", en: "Pigs", de: "Schweine" }],
        substance: ["AMP", "CIP"],
    };

    it("maps names between languages", () => {
        expect(displayName(vocab, "matrix", "Caecal content", "de")).toBe(
            "Blinddarminhalt"
        );
        expect(displayName(vocab, "matrix", "Caecal content", "en")).toBe(
            "Caecal content"
        );
        expect(englishName(vocab, "matrix", "Blinddarminhalt")).toBe(
            "Caecal content"
        );
        expect(englishName(vocab, "matrix", "caecal content")).toBe(
            "Caecal content"
        );
        expect(englishName(vocab, "matrix", "unknown")).toBeUndefined();
        expect(displayName(vocab, "matrix", "unknown", "de")).toBeUndefined();
        expect(
            displayCombination(
                combo(
                    "Chicken",
                    "Broilers",
                    "Slaughterhouse",
                    "Caecum",
                    "Caecal content"
                ),
                vocab,
                "de"
            )
        ).toEqual(
            combo(
                "Huhn",
                "Masthähnchen",
                "Schlachthof",
                "Blinddarm",
                "Blinddarminhalt"
            )
        );
    });

    it("canonicalises resolvable values and returns the ones that no longer resolve", () => {
        const state = base("resistance", "trend", {
            organism: "Salmonella spp.",
            filters: {
                ...emptyExplorerState("resistance", "trend").filters,
                matrix: ["caecal content", "Gone matrix"],
                species: ["Cows"],
            },
            combinations: [
                combo(
                    "Chicken",
                    "Broilers",
                    "Slaughterhouse",
                    "Caecum",
                    "Caecal content"
                ),
                combo(
                    "Chicken",
                    "Broilers",
                    "Slaughterhouse",
                    "Caecum",
                    "Gone matrix"
                ),
                combo("Chicken", "", "", "", ""),
            ],
            substances: ["amp", "XYZ"],
        });
        const { state: out, unresolved } = resolveAgainstVocabulary(
            state,
            vocab
        );
        expect(out.filters.matrix).toEqual(["Caecal content"]);
        expect(out.filters.species).toEqual([]);
        expect(out.substances).toEqual(["AMP"]);
        expect(out.combinations).toEqual([
            combo(
                "Chicken",
                "Broilers",
                "Slaughterhouse",
                "Caecum",
                "Caecal content"
            ),
            combo("Chicken", "", "", "", ""),
        ]);
        expect(unresolved).toEqual([
            { key: "matrix", value: "Gone matrix" },
            { key: "species", value: "Cows" },
            {
                key: "combination",
                value: "Chicken~Broilers~Slaughterhouse~Caecum~Gone matrix",
            },
            { key: "substance", value: "XYZ" },
        ]);
    });

    it("dedupes after canonicalising", () => {
        const r = resolveAgainstVocabulary(
            base("resistance", "trend", {
                filters: {
                    ...emptyExplorerState("resistance", "trend").filters,
                    superCategorySampleOrigin: ["chicken", "Chicken", "Huhn"],
                },
                substances: ["amp", "AMP"],
                combinations: [
                    combo("chicken", "", "", "", ""),
                    combo("Huhn", "", "", "", ""),
                ],
            }),
            vocab
        );
        expect(r.state.filters.superCategorySampleOrigin).toEqual(["Chicken"]);
        expect(r.state.substances).toEqual(["AMP"]);
        expect(r.state.combinations).toEqual([
            combo("Chicken", "", "", "", ""),
        ]);
    });

    it("prefers an English match anywhere in the list over a German one", () => {
        const v: Vocabulary = {
            matrix: [
                { documentId: "a", en: "Alpha", de: "Beta" },
                { documentId: "b", en: "Beta", de: "Gamma" },
            ],
        };
        expect(englishName(v, "matrix", "Beta")).toBe("Beta");
        expect(englishName(v, "matrix", "beta")).toBe("Beta");
        expect(englishName(v, "matrix", "Gamma")).toBe("Beta");
    });

    it("drops an unresolved organism and skips keys without a list", () => {
        const r = resolveAgainstVocabulary(
            base("prevalence", "chart", {
                organism: "Nope",
                filters: {
                    ...emptyExplorerState("prevalence", "chart").filters,
                    matrix: ["Whatever"],
                },
            }),
            {
                microorganism: vocab.microorganism,
            }
        );
        expect(r.state.organism).toBeUndefined();
        expect(r.state.filters.matrix).toEqual(["Whatever"]);
        expect(r.unresolved).toEqual([{ key: "microorganism", value: "Nope" }]);
    });

    it("does not report hidden combinations twice", () => {
        const r = resolveAgainstVocabulary(
            base("typing", "chart", {
                hiddenCombinations: [combo("Chicken", "Nope", "", "", "")],
            }),
            vocab
        );
        expect(r.state.hiddenCombinations).toEqual([]);
        expect(r.unresolved).toEqual([
            { key: "hideCombination", value: "Chicken~Nope~-~-~-" },
        ]);
    });
});

describe("history rule", () => {
    const a = base("prevalence", "chart", { organism: "Salmonella spp." });
    it("pushes for dataset, view and organism changes", () => {
        expect(historyActionFor(a, { ...a, view: "table" })).toBe("push");
        expect(
            historyActionFor(
                a,
                base("typing", "chart", { organism: "Salmonella spp." })
            )
        ).toBe("push");
        expect(historyActionFor(a, { ...a, organism: "Listeria" })).toBe(
            "push"
        );
        expect(historyActionFor(null, a)).toBe("push");
    });
    it("replaces for filter, year, pick and language changes", () => {
        expect(
            historyActionFor(a, {
                ...a,
                filters: { ...a.filters, matrix: ["x"] },
            })
        ).toBe("replace");
        expect(historyActionFor(a, { ...a, yearFrom: 2020 })).toBe("replace");
        expect(historyActionFor(a, { ...a, combinations: [combo("A")] })).toBe(
            "replace"
        );
        expect(
            historyActionFor(a, { ...a, substances: ["AMP"], year: 2021 })
        ).toBe("replace");
        expect(historyActionFor(a, { ...a, lang: "en" })).toBe("replace");
    });
});
