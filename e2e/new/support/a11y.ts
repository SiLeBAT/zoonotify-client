import AxeBuilder from "@axe-core/playwright";
import { expect, Page } from "@playwright/test";

const WCAG_21_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

/**
 * axe over the whole page, WCAG 2.1 AA. The definition of done asks for this on
 * a page that shows data (serve recordings first), at both viewport projects.
 * Pass `exclude` only for a third-party widget, with a comment saying why.
 */
export async function expectNoAxeViolations(
    page: Page,
    exclude: string[] = []
): Promise<void> {
    // Let fades and transitions finish: axe would measure half-transparent
    // colours and report contrast failures that are not real.
    await page.evaluate(() =>
        Promise.all(document.getAnimations().map((a) => a.finished))
    );
    let builder = new AxeBuilder({ page }).withTags(WCAG_21_AA);
    for (const selector of exclude) builder = builder.exclude(selector);
    const { violations } = await builder.analyze();
    expect(
        violations.map(
            (v) =>
                `${v.id} (${v.impact}): ${v.nodes
                    .map((n) => n.target)
                    .join(", ")}`
        )
    ).toEqual([]);
}

/** The page never scrolls sideways (only a table may, inside itself). */
export async function expectNoHorizontalScroll(page: Page): Promise<void> {
    const overflow = await page.evaluate(
        () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth
    );
    expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(0);
}
