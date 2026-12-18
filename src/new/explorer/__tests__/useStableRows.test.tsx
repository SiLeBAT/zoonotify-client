import { renderHook } from "@testing-library/react";
import { useStableRows } from "../useStableRows";

describe("useStableRows", () => {
    const a = { id: 1 };
    const b = { id: 2 };

    it("keeps the first array while the same rows come again", () => {
        const first = [a, b];
        const { result, rerender } = renderHook(
            ({ rows }) => useStableRows(rows),
            { initialProps: { rows: first } }
        );
        rerender({ rows: [a, b] });
        expect(result.current).toBe(first);
    });

    it("takes the new array when a row or the order changes", () => {
        const { result, rerender } = renderHook(
            ({ rows }) => useStableRows(rows),
            { initialProps: { rows: [a, b] } }
        );
        const next = [b, a];
        rerender({ rows: next });
        expect(result.current).toBe(next);
        const shorter = [b];
        rerender({ rows: shorter });
        expect(result.current).toBe(shorter);
    });
});
