/** File names of every explorer download (PNG and CSV ZIP), so all views name them alike. */

/** `salmonella-spp` for a file name. */
export const slugOf = (name: string): string =>
    name
        .normalize("NFKD")
        .replace(/[^\w\s.-]/g, "")
        .trim()
        .replace(/[\s.]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
        .toLowerCase() || "chart";

/** `2026-12-17` in the visitor's time zone (not UTC: late evening must not name tomorrow). */
export const localDate = (now: Date): string =>
    [
        String(now.getFullYear()).padStart(4, "0"),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0"),
    ].join("-");

/**
 * `zoonotify-<view>-<organism>[-<year>]-<local date>.png`, e.g.
 * `zoonotify-prevalence-salmonella-spp-2026-12-17.png`.
 */
export const chartPngName = (
    view: string,
    organism: string,
    now: Date,
    year?: number
): string =>
    `zoonotify-${view}-${slugOf(organism)}${
        year === undefined ? "" : `-${year}`
    }-${localDate(now)}.png`;

/** `2026-12-16T10-20-30-123Z`, safe in file names. */
export const fileTimestamp = (date: Date): string =>
    date.toISOString().replace(/[:.]/g, "-");

/** `data_package_<stamp>.zip`: the name the current frontend gives its CSV download. */
export const dataPackageName = (now: Date): string =>
    `data_package_${fileTimestamp(now)}.zip`;
