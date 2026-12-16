import { formatLastUpdate, versionSources } from "../versionText";

describe("formatLastUpdate", () => {
    it("writes an ISO timestamp as DD.MM.YYYY", () => {
        expect(formatLastUpdate("2026-12-03T10:15:00.000Z")).toBe("03.12.2026");
    });

    it("also reads a date with a space before the time", () => {
        expect(formatLastUpdate("2026-01-09 08:00:00")).toBe("09.01.2026");
    });

    it("returns an empty string for something that is not a date", () => {
        expect(formatLastUpdate("")).toBe("");
        expect(formatLastUpdate(undefined)).toBe("");
        expect(formatLastUpdate("yesterday")).toBe("");
    });
});

describe("versionSources", () => {
    it("names the commit when there is one, else the package version", () => {
        expect(
            versionSources({
                clientCommit: "abc1234",
                clientVersion: "1.2.3",
                serverCommit: "def5678",
                serverVersion: "4.5.6",
            })
        ).toEqual({
            client: { kind: "commit", value: "abc1234" },
            server: { kind: "commit", value: "def5678" },
        });
        expect(
            versionSources({
                clientCommit: "",
                clientVersion: "1.2.3",
                serverCommit: null,
                serverVersion: "4.5.6",
            })
        ).toEqual({
            client: { kind: "version", value: "1.2.3" },
            server: { kind: "version", value: "4.5.6" },
        });
    });

    it("reports an unknown server when the CMS has not answered yet", () => {
        expect(
            versionSources({
                clientCommit: "",
                clientVersion: "1.2.3",
                serverCommit: "",
                serverVersion: "",
            }).server
        ).toBeNull();
    });
});
