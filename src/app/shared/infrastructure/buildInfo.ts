/**
 * What webpack's DefinePlugin knows about this build, for code that must not
 * import `src/environment.tsx` (outside the new frontend's import list).
 * Unbundled (Jest) every value is empty.
 */
declare const webappVersion: string | undefined;
declare const commitHash: string | undefined;
declare const lastChange: string | undefined;

export const BUILD_INFO = {
    version: typeof webappVersion === "string" ? webappVersion : "",
    /** Short git hash of the deployed commit; only set on QA builds. */
    commitHash: typeof commitHash === "string" ? commitHash : "",
    /** ISO timestamp of the build. */
    lastChange: typeof lastChange === "string" ? lastChange : "",
};
