import {
    anchorOf,
    buildSections,
    ExplanationEntry,
    slugify,
} from "../sections";

const entry = (over: Partial<ExplanationEntry>): ExplanationEntry => ({
    id: 1,
    title: "Title",
    description: "Text",
    section: "METHODEN",
    ...over,
});

describe("slugify", () => {
    it("lower-cases, strips accents and joins with dashes", () => {
        expect(slugify("  Über ZooNotify: Daten! ")).toBe(
            "uber-zoonotify-daten"
        );
    });
});

describe("anchorOf", () => {
    it("prefers slug, then uid, then sec-<id>, then the slugified title", () => {
        expect(anchorOf(entry({ slug: "s", uid: "u" }))).toBe("s");
        expect(anchorOf(entry({ uid: "u" }))).toBe("u");
        expect(anchorOf(entry({ id: 12 }))).toBe("sec-12");
        expect(anchorOf(entry({ id: undefined, title: "Über uns" }))).toBe(
            "uber-uns"
        );
    });
});

describe("buildSections", () => {
    const items = [
        entry({ id: 1, section: "DATEN", title: "d" }),
        entry({ id: 2, section: "GRAPHIKEN", title: "g" }),
        entry({ id: 3, section: "HINTERGRUND", title: "b1" }),
        entry({ id: 4, section: "METHODEN", title: "m" }),
        entry({ id: 5, section: "HINTERGRUND", title: "b2" }),
        entry({ id: 6, section: "MAIN", title: "main" }),
        entry({ id: 7, section: "SOMETHING_NEW", title: "other" }),
    ];

    it("orders MAIN, Background, Methods, Graphs, Data and keeps CMS order inside", () => {
        const sections = buildSections(items);
        expect(sections.map((s) => s.code)).toEqual([
            "MAIN",
            "BACKGROUND",
            "METHODS",
            "GRAPHS",
            "DATA",
        ]);
        expect(
            sections
                .find((s) => s.code === "BACKGROUND")
                ?.entries.map((e) => e.title)
        ).toEqual(["b1", "b2"]);
    });

    it("treats an unknown section as MAIN (today's rule)", () => {
        const main = buildSections(items)[0];
        expect(main.entries.map((e) => e.title)).toEqual(["main", "other"]);
    });

    it("leaves out sections without entries and gives entries their anchor", () => {
        const sections = buildSections([entry({ id: 9, section: "DATEN" })]);
        expect(sections).toHaveLength(1);
        expect(sections[0].entries[0].anchor).toBe("sec-9");
    });

    it("drops entries without a title or text", () => {
        expect(
            buildSections([entry({ description: "  " }), entry({ title: "" })])
        ).toEqual([]);
    });
});
