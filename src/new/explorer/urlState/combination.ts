import { Combination, COMBINATION_DIMENSIONS } from "./model";

export const COMBINATION_SEPARATOR = "~";
export const EMPTY_DIMENSION = "-";

/** `Chicken~Broilers~-~Caecum~Caecal content`; species leads when the combination has it. */
export const serializeCombination = (c: Combination): string =>
    COMBINATION_DIMENSIONS.filter(
        (d) => d !== "species" || c.species !== undefined
    )
        .map((d) => {
            const value = (c[d] ?? "").trim();
            if (value.includes(COMBINATION_SEPARATOR)) {
                throw new Error(
                    `Name "${value}" contains "${COMBINATION_SEPARATOR}" and cannot be written in a combination`
                );
            }
            return value === "" ? EMPTY_DIMENSION : value;
        })
        .join(COMBINATION_SEPARATOR);

/** Five parts (no species) or six (species first). Anything else is not a combination. */
export const parseCombination = (text: string): Combination | undefined => {
    const parts = text
        .split(COMBINATION_SEPARATOR)
        .map((p) => (p.trim() === EMPTY_DIMENSION ? "" : p.trim()));
    if (parts.length !== 5 && parts.length !== 6) return undefined;
    const dims =
        parts.length === 6
            ? COMBINATION_DIMENSIONS
            : COMBINATION_DIMENSIONS.slice(1);
    const out: Record<string, string> = {};
    dims.forEach((d, i) => (out[d] = parts[i]));
    return out as unknown as Combination;
};
