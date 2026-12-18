import { act, renderHook, waitFor } from "@testing-library/react";
import { DatasetDefinition, OrganismOption, Slice } from "../model";
import { useDataset } from "../useDataset";

const option = (en: string): OrganismOption => ({
    documentId: en,
    en,
    label: en,
    count: 1,
});
const A = option("A");
const B = option("B");

const slice = (organism: string): Slice => ({
    organism,
    language: "de",
    rows: [],
});

function deferred<T>(): {
    promise: Promise<T>;
    resolve: (v: T) => void;
} {
    let settle: (v: T) => void = () => undefined;
    const promise = new Promise<T>((resolve) => (settle = resolve));
    return { promise, resolve: settle };
}

function datasetWith(
    loadSlice: DatasetDefinition["loadSlice"],
    peekSlice?: DatasetDefinition["peekSlice"]
): DatasetDefinition {
    return {
        id: "prevalence",
        labelKey: "x",
        dimensions: [],
        lookups: {},
        views: [],
        summaryKey: "x",
        loadOrganisms: async () => [A, B],
        loadSlice,
        peekSlice,
    };
}

describe("useDataset", () => {
    it("drops the answer of an older, slower organism load (newest wins)", async () => {
        const first = deferred<Slice>();
        const second = deferred<Slice>();
        const loadSlice = jest
            .fn()
            .mockImplementation((o: OrganismOption) =>
                o.en === "A" ? first.promise : second.promise
            );
        const dataset = datasetWith(loadSlice);
        const { result, rerender } = renderHook(
            ({ requested }) => useDataset(dataset, "de", requested),
            { initialProps: { requested: "A" } }
        );
        await waitFor(() => expect(loadSlice).toHaveBeenCalledTimes(1));

        rerender({ requested: "B" });
        await waitFor(() => expect(loadSlice).toHaveBeenCalledTimes(2));
        await act(async () => second.resolve(slice("B")));
        await waitFor(() => expect(result.current.slice.status).toBe("ready"));

        // The first load answers late: it must not replace B's slice.
        await act(async () => first.resolve(slice("A")));
        expect(result.current.slice).toEqual({
            status: "ready",
            value: slice("B"),
        });
    });

    it("skips the loading state for a slice the cache already holds", async () => {
        const cached = slice("A");
        const dataset = datasetWith(
            async () => cached,
            () => cached
        );
        const seen: string[] = [];
        const { result } = renderHook(() => {
            const data = useDataset(dataset, "de", "A");
            if (data.organism) seen.push(data.slice.status);
            return data;
        });
        await waitFor(() => expect(result.current.organism).toBeDefined());
        expect(seen.length).toBeGreaterThan(0);
        expect(seen.every((status) => status === "ready")).toBe(true);
    });
});
