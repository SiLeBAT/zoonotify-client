import { formatUpdateDate } from "../useDataUpdate";

describe("formatUpdateDate", () => {
    it("writes DD.MM.YYYY", () => {
        expect(formatUpdateDate("2026-11-13T12:00:00.000Z")).toBe("13.11.2026");
    });
    it("gives null for something that is not a date", () => {
        expect(formatUpdateDate("soon")).toBeNull();
    });
});
