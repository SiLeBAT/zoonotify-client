import { test, expect } from "./support/test";
import { recorded } from "./support/cms";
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
    await cms.serve([recorded("**/api/example*", "example")]);
    await visit(page, "", "de");

    const answer = await page.evaluate(async () => {
        const response = await fetch(`${window.location.origin}/api/example`);
        return response.json();
    });

    expect(answer).toEqual({ data: [{ id: 1, name: "recorded" }], meta: {} });
});

test("a CMS call without a recording is blocked", async ({ page, cms }) => {
    await cms.serve([]);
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
    // The fixture would fail this test for the unserved call; this one proves
    // it by catching the failure instead.
    test.fail();
});
