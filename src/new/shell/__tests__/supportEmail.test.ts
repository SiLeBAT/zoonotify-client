import { fetchSupportEmail } from "../supportEmail";

const respond = (status: number, body?: unknown): void => {
    global.fetch = jest.fn().mockResolvedValue({
        status,
        headers: new Headers(),
        json: async () => body,
    }) as unknown as typeof fetch;
};

describe("fetchSupportEmail", () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("returns the address from the CMS configuration", async () => {
        respond(200, { data: { supportEmail: "help@example.org" } });
        await expect(fetchSupportEmail()).resolves.toBe("help@example.org");
    });

    it("returns undefined when the configuration has no address", async () => {
        respond(200, { data: { supportEmail: "  " } });
        await expect(fetchSupportEmail()).resolves.toBeUndefined();
    });

    it("returns undefined when the CMS answers with an error", async () => {
        respond(500);
        await expect(fetchSupportEmail()).resolves.toBeUndefined();
    });

    it("returns undefined when the CMS cannot be reached", async () => {
        global.fetch = jest
            .fn()
            .mockRejectedValue(
                new TypeError("network")
            ) as unknown as typeof fetch;
        await expect(fetchSupportEmail()).resolves.toBeUndefined();
    });
});
