import { expect, Locator, Page } from "@playwright/test";

/**
 * Presses Tab until `target` has focus, so a spec reaches a control the way a
 * keyboard user does. Fails after `maxTabs` presses (a focus trap, or a
 * control that is not focusable at all).
 */
export async function tabTo(
    page: Page,
    target: Locator,
    maxTabs = 40
): Promise<void> {
    for (let pressed = 0; pressed <= maxTabs; pressed += 1) {
        if (await target.evaluate((el) => el === document.activeElement)) {
            return;
        }
        await page.keyboard.press("Tab");
    }
    throw new Error(
        `tabTo: not reached with the keyboard in ${maxTabs} Tab presses`
    );
}

/** Focus `target` by keyboard, then press Enter on it. */
export async function activateByKeyboard(
    page: Page,
    target: Locator
): Promise<void> {
    await tabTo(page, target);
    await expect(target).toBeFocused();
    await page.keyboard.press("Enter");
}
