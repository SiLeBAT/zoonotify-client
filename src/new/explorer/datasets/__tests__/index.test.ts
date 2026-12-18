import { BUILT_DATASETS } from "../index";

it("offers the datasets in the order Prevalence, Resistance, Typing", () => {
    expect(BUILT_DATASETS.map((d) => d.id)).toEqual([
        "prevalence",
        "resistance",
        "typing",
    ]);
});
