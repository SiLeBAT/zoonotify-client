import {
    ALL,
    buildEvaluationsSearch,
    parseEvaluationsSearch,
} from "../urlState";
import { FILTER_KEYS, TOKENS } from "../tokens";

describe("parseEvaluationsSearch", () => {
    test("no parameters selects everything", () => {
        const { selection, lang } = parseEvaluationsSearch("");
        expect(selection).toEqual(ALL);
        expect(lang).toBeUndefined();
    });

    test("reads today's comma-joined production link", () => {
        const { selection, lang } = parseEvaluationsSearch(
            "?division=TIERE,LEBENSMITTEL&microorganism=SALMONELLA_SPP&diagramType=MDR&lang=en"
        );
        expect(selection.division).toEqual(["TIERE", "LEBENSMITTEL"]);
        expect(selection.microorganism).toEqual(["SALMONELLA_SPP"]);
        expect(selection.diagramType).toEqual(["MDR"]);
        expect(selection.matrix).toEqual(TOKENS.matrix);
        expect(lang).toBe("en");
    });

    test("drops unknown codes, and a parameter with none left selects everything", () => {
        const { selection } = parseEvaluationsSearch(
            "?division=TIERE,NOPE&category=NOPE"
        );
        expect(selection.division).toEqual(["TIERE"]);
        expect(selection.category).toEqual(TOKENS.category);
    });

    test("accepts the old misspelling of Listeria", () => {
        const { selection } = parseEvaluationsSearch(
            "?microorganism=LISTERIS_MONOCYTOGENES"
        );
        expect(selection.microorganism).toEqual(["LISTERIA_MONOCYTOGENES"]);
    });

    test("an empty parameter means no restriction, never an error", () => {
        expect(parseEvaluationsSearch("?matrix=").selection.matrix).toEqual(
            TOKENS.matrix
        );
        expect(
            parseEvaluationsSearch("?matrix=&division=TIERE").selection
        ).toMatchObject({ matrix: TOKENS.matrix, division: ["TIERE"] });
    });

    test("ignores a lang other than de or en", () => {
        expect(parseEvaluationsSearch("?lang=fr").lang).toBeUndefined();
        expect(parseEvaluationsSearch("?locale=de").lang).toBe("de");
    });
});

describe("buildEvaluationsSearch", () => {
    test("everything selected writes only lang", () => {
        expect(buildEvaluationsSearch(ALL, "de")).toBe("?lang=de");
    });

    test("a narrowed filter is comma-joined, in key order, before lang", () => {
        const search = buildEvaluationsSearch(
            {
                ...ALL,
                diagramType: ["MDR"],
                division: ["TIERE", "LEBENSMITTEL"],
            },
            "en"
        );
        expect(search).toBe(
            "?division=TIERE,LEBENSMITTEL&diagramType=MDR&lang=en"
        );
    });

    test("nothing selected is written like everything selected: no parameter", () => {
        const search = buildEvaluationsSearch({ ...ALL, matrix: [] }, "de");
        expect(search).toBe("?lang=de");
    });

    test("every filter key round-trips", () => {
        for (const key of FILTER_KEYS) {
            const selection = { ...ALL, [key]: [TOKENS[key][0]] };
            expect(
                parseEvaluationsSearch(buildEvaluationsSearch(selection, "de"))
                    .selection
            ).toEqual(selection);
        }
    });
});
