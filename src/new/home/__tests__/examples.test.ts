import { translateLegacyUrl } from "../../legacyUrl";
import welcome from "../../legacyUrl/__tests__/fixtures/welcome-links.json";
import { parseExplorerUrl } from "../../explorer/urlState";
import homeDe from "../../../locales/de/new/Home.json";
import homeEn from "../../../locales/en/new/Home.json";
import { EXAMPLES, STAGES, splitUrl } from "../examples";

/** What the legacy translator makes of production's prevalence and resistance welcome links. */
function translatedWelcomeLinks(): string[] {
    return welcome.en
        .filter((link) => /^\/(prevalence|antibiotic-resistance)\?/.test(link))
        .map((link) =>
            translateLegacyUrl(link, {
                origin: "https://example.org",
                basePath: "",
                builtPages: [
                    { path: "explore/prevalence" },
                    { path: "explore/resistance" },
                ],
            })
        )
        .flatMap((result) =>
            result.kind === "new"
                ? [
                      result.to.pathname +
                          result.to.search.replace(/&?lang=en/, ""),
                  ]
                : []
        );
}

test("every example is one of production's welcome sample queries, translated", () => {
    const translated = translatedWelcomeLinks();
    expect(translated.length).toBeGreaterThan(10);
    for (const example of EXAMPLES) expect(translated).toContain(example.url);
});

test("examples read as explorer URLs without problems", () => {
    for (const example of EXAMPLES) {
        const { pathname, search } = splitUrl(example.url);
        const { state, problems } = parseExplorerUrl(pathname, search);
        expect(problems).toEqual([]);
        expect(state?.organism).toBeTruthy();
    }
});

test("the three food-chain stages each have examples, ids are unique", () => {
    expect(STAGES).toEqual(["feed", "animals", "food"]);
    for (const stage of STAGES)
        expect(EXAMPLES.some((e) => e.stage === stage)).toBe(true);
    expect(new Set(EXAMPLES.map((e) => e.id)).size).toBe(EXAMPLES.length);
});

test("both datasets are covered and several values per filter are kept", () => {
    const datasets = new Set(EXAMPLES.map((e) => e.dataset));
    expect(datasets).toEqual(new Set(["prevalence", "resistance"]));
    const many = EXAMPLES.some((e) => {
        const { pathname, search } = splitUrl(e.url);
        const filters = parseExplorerUrl(pathname, search).state?.filters;
        return Object.values(filters ?? {}).some((v) => v.length > 1);
    });
    expect(many).toBe(true);
});

test("every example has a label in both languages, and so has every stage", () => {
    for (const home of [homeDe, homeEn]) {
        for (const example of EXAMPLES)
            expect(
                (home.chain.examples as Record<string, string>)[example.id]
            ).toBeTruthy();
        for (const stage of STAGES)
            expect(
                (home.chain.stages as Record<string, string>)[stage]
            ).toBeTruthy();
    }
});
