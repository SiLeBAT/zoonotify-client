import { fileTimestamp } from "../../../../exportNames";
import { Bar } from "../bars";
import { multiZipContents, toMultiCsv } from "../csv";

const bar: Bar = {
    key: "k",
    combination: {
        superCategorySampleOrigin: "",
        sampleOrigin: "",
        samplingStage: "",
        matrixGroup: "",
        matrix: "",
    },
    name: 'Frisch "fleisch" – Einzelhandel',
    n: 40,
    groups: [
        { code: 0, count: 30, share: 0.75 },
        { code: 5, count: 10, share: 0.25 },
    ],
};
const headers = {
    combination: "C",
    group: "G",
    isolates: "I",
    tested: "T",
    proportion: "P",
};
const labels = (code: number): string => `g${code}`;

describe("multi-resistance CSV", () => {
    it("has one row per combination and group, N on every row, proportion in percent", () => {
        const lines = toMultiCsv([bar], headers, labels, ".").split("\n");
        expect(lines[0]).toBe("\uFEFFC;G;I;T;P");
        expect(lines[1]).toBe(
            '"Frisch ""fleisch"" – Einzelhandel";"g0";30;40;75.0'
        );
        expect(lines[2]).toBe(
            '"Frisch ""fleisch"" – Einzelhandel";"g5";10;40;25.0'
        );
        expect(
            toMultiCsv([bar], headers, labels, ",").split("\n")[1]
        ).toContain(";30;40;75,0");
    });

    it("rounds the percentage to one decimal", () => {
        const odd: Bar = {
            ...bar,
            n: 30,
            groups: [{ code: 0, count: 1, share: 1 / 30 }],
        };
        expect(
            toMultiCsv([odd], headers, labels, ",").split("\n")[1]
        ).toContain(";1;30;3,3");
    });

    it("packs two CSVs, the parameters and the README", () => {
        const files = multiZipContents({
            bars: [bar],
            headers,
            groupLabel: labels,
            readme: "README TEXT",
            searchParameters: { a: 1 },
            now: new Date("2026-12-17T10:00:00Z"),
        });
        const stamp = fileTimestamp(new Date("2026-12-17T10:00:00Z"));
        expect(Object.keys(files).sort()).toEqual(
            [
                `README_${stamp}.txt`,
                `multi_resistance_comma_${stamp}.csv`,
                `multi_resistance_dot_${stamp}.csv`,
                `search_parameters_${stamp}.txt`,
            ].sort()
        );
        expect(files[`README_${stamp}.txt`]).toBe("README TEXT");
    });
});
