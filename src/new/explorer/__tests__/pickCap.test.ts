import { listedPicks, MAX_PICKS, touchedRows } from "../pickCap";

describe("listedPicks", () => {
    const all = Array.from({ length: 20 }, (_, i) => `c${i + 1}`);

    it("lists everything when not collapsed", () => {
        expect(listedPicks(all, ["c5"], false)).toEqual(all);
    });

    it("collapsed: the picks first, then the first others up to 8 rows", () => {
        const out = listedPicks(all, ["c15", "c3"], true);
        expect(out).toEqual(["c15", "c3", "c1", "c2", "c4", "c5", "c6", "c7"]);
        expect(out).toHaveLength(MAX_PICKS);
    });

    it("collapsed without picks: the first 8", () => {
        expect(listedPicks(all, [], true)).toEqual(all.slice(0, 8));
    });

    it("collapsed with fewer than 8 entries: all of them", () => {
        expect(listedPicks(all.slice(0, 3), [], true)).toEqual(all.slice(0, 3));
    });

    it("keeps every pick even when there are more than 8", () => {
        expect(listedPicks(all, all.slice(0, 10), true)).toEqual(
            all.slice(0, 10)
        );
    });
});

describe("touchedRows", () => {
    const all = ["a", "b", "c", "d", "e"];

    it("is nothing while everything is drawn", () => {
        expect(touchedRows(all, all)).toEqual([]);
    });

    it("is the drawn rows when few are drawn", () => {
        expect(touchedRows(all, ["b"])).toEqual(["b"]);
    });

    it("is the hidden rows when only a few are hidden", () => {
        expect(touchedRows(all, ["a", "b", "d", "e"])).toEqual(["c"]);
    });
});
