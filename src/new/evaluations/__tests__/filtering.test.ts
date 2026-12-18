import { countsFor, filterEvaluations, groupByDivision } from "../filtering";
import { Evaluation } from "../model";
import { ALL } from "../urlState";

const make = (id: string, over: Partial<Evaluation>): Evaluation => ({
    id,
    title: `T${id}`,
    description: "d",
    division: "TIERE",
    microorganism: "E_COLI",
    category: "HUHN",
    productionType: "MASTHAEHNCHEN",
    matrix: "KOT_STAUB",
    diagramType: "MDR",
    chartPath: "c",
    dataPath: "d",
    ...over,
});
const rows = [
    make("1", {}),
    make("2", { division: "LEBENSMITTEL", microorganism: "MRSA" }),
    make("3", { division: "TIERE", microorganism: "MRSA" }),
];

test("everything selected keeps every row", () => {
    expect(filterEvaluations(rows, ALL)).toHaveLength(3);
});

test("a value list keeps rows with any of its values; filters combine with AND", () => {
    const out = filterEvaluations(rows, {
        ...ALL,
        division: ["TIERE"],
        microorganism: ["MRSA", "STEC"],
    });
    expect(out.map((r) => r.id)).toEqual(["3"]);
});

test("an empty selection keeps nothing", () => {
    expect(filterEvaluations(rows, { ...ALL, matrix: [] })).toEqual([]);
});

test("counts are taken under the other filters, not the filter itself", () => {
    const counts = countsFor(rows, "division", {
        ...ALL,
        division: ["TIERE"],
        microorganism: ["MRSA"],
    });
    expect(counts.TIERE).toBe(1);
    expect(counts.LEBENSMITTEL).toBe(1);
    expect(counts.FUTTERMITTEL).toBe(0);
});

test("groups follow feed, animals, food, multiple and keep empty groups", () => {
    const groups = groupByDivision(rows, ALL.division);
    expect(groups.map((g) => g.division)).toEqual([
        "FUTTERMITTEL",
        "TIERE",
        "LEBENSMITTEL",
        "MULTIPLE",
    ]);
    expect(groups[1].items.map((r) => r.id)).toEqual(["1", "3"]);
    expect(groups[0].items).toEqual([]);
});

test("only selected divisions get a group", () => {
    expect(
        groupByDivision(rows, ["LEBENSMITTEL"]).map((g) => g.division)
    ).toEqual(["LEBENSMITTEL"]);
});
