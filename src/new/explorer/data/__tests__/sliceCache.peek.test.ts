import { LoadCache } from "../sliceCache";

describe("LoadCache.peek", () => {
    it("is undefined until the load has resolved, then the value, synchronously", async () => {
        const cache = new LoadCache<number>();
        let settle: (n: number) => void = () => undefined;
        const pending = cache.get(
            "k",
            () => new Promise<number>((resolve) => (settle = resolve))
        );
        expect(cache.peek("k")).toBeUndefined();
        settle(7);
        await pending;
        expect(cache.peek("k")).toBe(7);
    });

    it("forgets a failed load", async () => {
        const cache = new LoadCache<number>();
        await cache
            .get("k", () => Promise.reject(new Error("x")))
            .catch(() => undefined);
        expect(cache.peek("k")).toBeUndefined();
    });
});
