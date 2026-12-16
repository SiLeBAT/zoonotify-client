/**
 * A key the new frontend asked for and no catalogue has. The browser tests
 * fail on this marker (e2e/new/support/test.ts), so a missing translation
 * breaks the build instead of showing a raw key to a reader.
 */
export const MISSING_KEY_MARKER = "zn-missing-key";

/** i18next's parseMissingKeyHandler: report the key, show it as it is. */
export function reportMissingKey(key: string): string {
    // eslint-disable-next-line no-console
    console.error(`${MISSING_KEY_MARKER}: ${key}`);
    return key;
}
