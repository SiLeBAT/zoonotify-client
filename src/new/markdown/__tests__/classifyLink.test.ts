import { classifyLink, LinkTarget } from "../classifyLink";

const context = { origin: "https://zoonotify.bfr.berlin", basePath: "/new" };
const pages = [{ path: "prevalence" }, { path: "explore/prevalence" }];

const classify = (href: string, builtPages = pages): LinkTarget =>
    classifyLink(href, { ...context, builtPages });

describe("classifyLink", () => {
    it("sends a link to a built ZooNotify page through the router with the translated URL", () => {
        const result = classify("/prevalence?microorganism=Salmonella&lang=en");
        expect(result.kind).toBe("internal");
        if (result.kind !== "internal") return;
        expect(result.href).toMatch(
            /^https:\/\/zoonotify\.bfr\.berlin\/new\/explore\/prevalence/
        );
        expect(result.to.pathname).toBe("/explore/prevalence/chart");
        expect(result.to.search).toContain("lang=en");
    });

    it("trims the blanks some CMS links start with", () => {
        const result = classify(" /prevalence?lang=en ");
        expect(result.kind).toBe("internal");
    });

    it("leaves a link to a page that is not built as a plain same-tab link to the current frontend", () => {
        const result = classify("/evaluations?lang=de");
        expect(result).toEqual({
            kind: "plain",
            href: "https://zoonotify.bfr.berlin/evaluations?lang=de",
        });
    });

    it.each([
        "https://www.bfr.bund.de/en/",
        "http://data.europa.eu/eli/dir/2003/99/oj",
        "https://zoonotify.bfr.berlin/cms/uploads/x_1.png",
        "/cms/uploads/x_1.png",
    ])("opens %s in a new tab, untouched", (href) => {
        expect(classify(href)).toEqual({ kind: "external", href });
    });

    it.each(["#sec-3", "mailto:a@b.de", "tel:+49301234"])(
        "keeps %s in the same tab as it is",
        (href) => {
            expect(classify(href)).toEqual({ kind: "plain", href });
        }
    );

    it("treats a missing or empty href as plain", () => {
        expect(classify("")).toEqual({ kind: "plain", href: "" });
    });
});
