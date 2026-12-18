import { test, expect } from "./support/test";
import { matches, recorded } from "./support/cms";
import { visit } from "./support/visit";

/**
 * Proves the hook point for recorded CMS responses on the placeholder, which
 * makes no CMS call of its own: the page asks, the recording answers, and a
 * call without a recording is blocked and fails the test.
 */
test("a recorded CMS response answers the page's call", async ({
    page,
    cms,
}) => {
    await cms.serve([recorded("/api/example", "example")]);
    await visit(page, "", "de");

    const answer = await page.evaluate(async () => {
        const response = await fetch(`${window.location.origin}/api/example`);
        return response.json();
    });

    expect(answer).toEqual({ data: [{ id: 1, name: "recorded" }], meta: {} });
});

test("a recording answers whatever query string the call carries", async ({
    page,
    cms,
}) => {
    await cms.serve([recorded("/api/example", "example")]);
    await visit(page, "", "de");

    // Strapi-style: brackets, a literal "/" and an encoded one.
    const query =
        "filters[sampleOrigin][name][$eq]=a/b&populate=x%2Fy&pagination[pageSize]=100";
    const answer = await page.evaluate(async (q) => {
        const response = await fetch(
            `${window.location.origin}/api/example?${q}`
        );
        return response.json();
    }, query);

    expect(answer.data[0].name).toBe("recorded");
});

test("a recording matches by path, not by query", () => {
    const recording = recorded("/api/example", "example");
    expect(
        matches(recording, new URL("http://h/cms/api/example?a=b/c%2Fd"))
    ).toBe(true);
    expect(
        matches(recording, new URL("http://h/api/other?x=/api/example"))
    ).toBe(false);
});

test("a CMS call without a recording is blocked and fails the test", async ({
    page,
}) => {
    // The guard fixture fails this test at teardown for the unrecorded call;
    // test.fail() turns that failure into the pass.
    test.fail();
    await visit(page, "", "de");

    const failed = await page.evaluate(async () => {
        try {
            await fetch(`${window.location.origin}/api/unrecorded`);
            return false;
        } catch {
            return true;
        }
    });

    expect(failed).toBe(true);
});

test("query conditions tell recordings of one path apart", () => {
    const de = recorded("/api/example", "example", 200, { locale: "de" });
    const noFilter = recorded("/api/example", "example", 200, {
        "filters[a][$eq]": null,
    });
    const filtered = recorded("/api/example", "example", 200, {
        "filters[a][$eq]": /^x/,
    });
    const url = (query: string): URL =>
        new URL(`http://h/api/example?${query}`);

    expect(matches(de, url("locale=de&pagination[pageSize]=9"))).toBe(true);
    expect(matches(de, url("locale=en"))).toBe(false);
    expect(matches(de, url("pagination[pageSize]=9"))).toBe(false);
    expect(matches(noFilter, url("locale=de"))).toBe(true);
    expect(matches(noFilter, url("filters[a][$eq]=x1"))).toBe(false);
    expect(matches(filtered, url("filters[a][$eq]=x1"))).toBe(true);
    expect(matches(filtered, url("filters[a][$eq]=y1"))).toBe(false);
});
