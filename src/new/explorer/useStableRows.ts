import { useRef } from "react";

/**
 * `rows` itself while its content is unchanged (same rows in the same order), so memos keyed on it
 * keep their result. The shell filters again on every URL change (a pick included) and hands
 * every view a new array even when the same rows come out.
 */
export function useStableRows<R>(rows: R[]): R[] {
    const previous = useRef(rows);
    const same =
        previous.current.length === rows.length &&
        previous.current.every((row, i) => row === rows[i]);
    if (!same) previous.current = rows;
    return previous.current;
}
