import {
    chartPngName,
    dataPackageName,
    fileTimestamp,
    localDate,
    slugOf,
} from "../exportNames";

describe("slugOf", () => {
    it("makes a file-name part", () => {
        expect(slugOf("Salmonella spp.")).toBe("salmonella-spp");
        expect(slugOf("Escherichia coli (ESBL)")).toBe("escherichia-coli-esbl");
        expect(slugOf("***")).toBe("chart");
    });
});

describe("localDate", () => {
    it("uses the local calendar day, not UTC", () => {
        expect(localDate(new Date(2026, 11, 17, 23, 30))).toBe("2026-12-17");
        expect(localDate(new Date(2026, 0, 2, 0, 5))).toBe("2026-01-02");
    });
});

describe("chartPngName", () => {
    const now = new Date(2026, 11, 17, 9, 52);
    it("names view, organism and day", () => {
        expect(chartPngName("prevalence", "Salmonella spp.", now)).toBe(
            "zoonotify-prevalence-salmonella-spp-2026-12-17.png"
        );
    });
    it("puts the year before the day", () => {
        expect(chartPngName("typing", "Salmonella spp.", now, 2025)).toBe(
            "zoonotify-typing-salmonella-spp-2025-2026-12-17.png"
        );
    });
});

describe("dataPackageName", () => {
    it("is data_package_<stamp>.zip", () => {
        const now = new Date("2026-12-16T10:20:30.123Z");
        expect(fileTimestamp(now)).toBe("2026-12-16T10-20-30-123Z");
        expect(dataPackageName(now)).toBe(
            "data_package_2026-12-16T10-20-30-123Z.zip"
        );
    });
});
