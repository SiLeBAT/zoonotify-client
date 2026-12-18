import { LoadCache } from "../sliceCache";

describe("LoadCache", () => {
    it("loads once for the same key, also while the first load is still running", async () => {
        const cache = new LoadCache<number>();
        const load = jest.fn().mockResolvedValue(1);
        const [a, b] = await Promise.all([
            cache.get("k", load),
            cache.get("k", load),
        ]);
        await cache.get("k", load);
        expect([a, b]).toEqual([1, 1]);
        expect(load).toHaveBeenCalledTimes(1);
    });

    it("loads again for another key", async () => {
        const cache = new LoadCache<string>();
        await cache.get("a", async () => "a");
        expect(await cache.get("b", async () => "b")).toBe("b");
    });

    it("forgets a failed load so a retry asks again", async () => {
        const cache = new LoadCache<number>();
        await expect(
            cache.get("k", () => Promise.reject(new Error("down")))
        ).rejects.toThrow("down");
        await Promise.resolve();
        expect(cache.has("k")).toBe(false);
        expect(await cache.get("k", async () => 2)).toBe(2);
    });
});
