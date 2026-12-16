export interface VersionSource {
    kind: "commit" | "version";
    value: string;
}

/** "03.12.2026" from an ISO-like timestamp; "" when it is not one. */
export function formatLastUpdate(lastChange: string | undefined): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:[\sT]|$)/.exec(lastChange ?? "");
    return match ? `${match[3]}.${match[2]}.${match[1]}` : "";
}

/**
 * What identifies each side of the running software. On QA both sides report
 * the short hash of the deployed commit; elsewhere their package version.
 * `server` is null while the CMS has not answered (nothing in the session).
 */
export function versionSources(input: {
    clientCommit: string | null | undefined;
    clientVersion: string | null | undefined;
    serverCommit: string | null | undefined;
    serverVersion: string | null | undefined;
}): { client: VersionSource | null; server: VersionSource | null } {
    const pick = (
        commit: string | null | undefined,
        version: string | null | undefined
    ): VersionSource | null => {
        if (commit) return { kind: "commit", value: commit };
        if (version) return { kind: "version", value: version };
        return null;
    };
    return {
        client: pick(input.clientCommit, input.clientVersion),
        server: pick(input.serverCommit, input.serverVersion),
    };
}
