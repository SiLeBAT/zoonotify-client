import { Combination, serializeCombination } from "../../urlState";
import { TypingRow } from "./rows";

/** Combinations with fewer isolates are listed, not drawn and not pickable. */
export const MIN_ISOLATES = 10;

/** How many subtypes keep their own colour; the rest are lumped together. */
export const TOP_SUBTYPES = 10;

/** Key of the lumped subtypes (the views translate it). */
export const OTHER_SUBTYPES = "__other__";

/**
 * The short id of a typing organism, from its English CMS name: the chart's palette, axis title,
 * subtype order and wording follow it ("Methicillin-resistant ... (MRSA)" is "MRSA").
 */
export function typingKind(organismEn: string): string {
    if (organismEn.includes("(MRSA)")) return "MRSA";
    if (organismEn.includes("(STEC)")) return "STEC";
    return organismEn;
}

/**
 * Organisms whose subtypes follow a fixed order, as in the BfR report's figures; the rest follow
 * by isolate count. ("other CC398" is named per locale.)
 */
const SUBTYPE_ORDER: Record<string, string[]> = {
    "Listeria monocytogenes": ["IIa", "IIb", "IIc", "IVa", "IVb"],
    MRSA: [
        "CC398 t011",
        "CC398 t034",
        "other CC398",
        "andere CC398",
        "non CC398",
    ],
    "Enterococcus spp.": ["Enterococcus faecalis", "Enterococcus faecium"],
};

/** Listeria names may carry serotypes in brackets ("IIa (1/2a, 3a)"): count them as "IIa". */
const SEROTYPES_IN_BRACKETS = ["Listeria monocytogenes"];

/** The subtype name a row counts towards. */
export function subtypeOf(row: TypingRow, kind: string): string {
    return SEROTYPES_IN_BRACKETS.includes(kind)
        ? row.subtype.replace(/\s*\(.*\)$/, "")
        : row.subtype;
}

/** One combination in one sampling year: its N and the isolates per subtype. */
export interface CombinationGroup {
    /** `serializeCombination` of `combination`: the value written in the URL. */
    key: string;
    year: number;
    combination: Combination;
    /** Sample origin, matrix and sampling stage in the slice's language. */
    labels: { sampleOrigin: string; matrix: string; samplingStage: string };
    n: number;
    counts: Map<string, number>;
}

/**
 * The combination of a typing row: sample origin, matrix and sampling stage. Super-category and
 * matrix group are filters only, so they stay empty here (as in links from the current frontend).
 */
export function combinationOf(row: TypingRow): Combination {
    return {
        superCategorySampleOrigin: "",
        sampleOrigin: row.dims.sampleOrigin?.en ?? "",
        samplingStage: row.dims.samplingStage?.en ?? "",
        matrixGroup: "",
        matrix: row.dims.matrix?.en ?? "",
    };
}

/** "Sample origin, matrix, sampling stage" in the slice's language. */
export const labelOf = (group: CombinationGroup): string =>
    [group.labels.sampleOrigin, group.labels.matrix, group.labels.samplingStage]
        .filter(Boolean)
        .join(", ");

/** Sorted by label, then year (newest first when `newestFirst`). */
export function groupCombinations(
    rows: TypingRow[],
    kind: string
): CombinationGroup[] {
    const groups = new Map<string, CombinationGroup>();
    // N is a row's isolates of the WHOLE combination; rows that differ only in super-category or
    // matrix group (not part of the combination) are separate isolate sets, so their N add up,
    // the same way their subtype counts do. Rows of one such set repeat its N: count it once.
    const sets = new Map<string, Map<string, number>>();
    for (const row of rows) {
        const combination = combinationOf(row);
        const key = `${row.year}\u0000${serializeCombination(combination)}`;
        let group = groups.get(key);
        if (!group) {
            group = {
                key: serializeCombination(combination),
                year: row.year,
                combination,
                labels: {
                    sampleOrigin: row.dims.sampleOrigin?.label ?? "",
                    matrix: row.dims.matrix?.label ?? "",
                    samplingStage: row.dims.samplingStage?.label ?? "",
                },
                n: row.isolates,
                counts: new Map(),
            };
            groups.set(key, group);
        }
        const setKey = [
            row.dims.superCategorySampleOrigin?.en ?? "",
            row.dims.matrixGroup?.en ?? "",
        ].join("\u0000");
        const ofGroup = sets.get(`${row.year}\u0000${group.key}`) ?? new Map();
        sets.set(`${row.year}\u0000${group.key}`, ofGroup);
        ofGroup.set(setKey, Math.max(ofGroup.get(setKey) ?? 0, row.isolates));
        group.n = Array.from(ofGroup.values()).reduce((a, b) => a + b, 0);
        const subtype = subtypeOf(row, kind);
        group.counts.set(
            subtype,
            (group.counts.get(subtype) ?? 0) + row.inSubtype
        );
    }
    return Array.from(groups.values()).sort(
        (a, b) =>
            b.year - a.year ||
            labelOf(a).localeCompare(labelOf(b), undefined, { numeric: true })
    );
}

/**
 * The legend: the ten subtypes with the most isolates over `groups` keep their own segment
 * (listed subtypes first, in their fixed order), then OTHER_SUBTYPES if any subtype was lumped.
 * Only combinations with N >= MIN_ISOLATES count.
 */
export function rankSubtypes(
    groups: CombinationGroup[],
    kind: string
): string[] {
    const weights = new Map<string, number>();
    for (const group of groups) {
        if (group.n < MIN_ISOLATES) continue;
        for (const [subtype, count] of group.counts)
            weights.set(subtype, (weights.get(subtype) ?? 0) + count);
    }
    const ranked = Array.from(weights.keys()).sort(
        (a, b) =>
            (weights.get(b) ?? 0) - (weights.get(a) ?? 0) || a.localeCompare(b)
    );
    const order = SUBTYPE_ORDER[kind] ?? [];
    const position = (s: string): number =>
        order.includes(s) ? order.indexOf(s) : order.length;
    const top = ranked.slice(0, TOP_SUBTYPES).sort((a, b) => {
        // Array.prototype.sort is stable: unlisted subtypes keep their rank.
        return position(a) - position(b);
    });
    return ranked.length > TOP_SUBTYPES ? [...top, OTHER_SUBTYPES] : top;
}

/** Isolates of one legend entry in a group (the lumped subtypes add up). */
export function countFor(
    group: CombinationGroup,
    subtype: string,
    legend: string[]
): number {
    if (subtype !== OTHER_SUBTYPES) return group.counts.get(subtype) ?? 0;
    const named = new Set(legend);
    let sum = 0;
    for (const [name, count] of group.counts)
        if (!named.has(name)) sum += count;
    return sum;
}

/** Share of a group's isolates, in percent. */
export const shareOf = (count: number, group: CombinationGroup): number =>
    group.n > 0 ? (100 * count) / group.n : 0;

/** Which combinations are drawn: the picked ones, else all but the hidden ones. */
export function drawnKeys(
    pickable: CombinationGroup[],
    shown: Combination[],
    hidden: Combination[]
): Set<string> {
    const all = pickable.map((g) => g.key);
    if (shown.length > 0) {
        const wanted = new Set(shown.map(serializeCombination));
        return new Set(all.filter((k) => wanted.has(k)));
    }
    const away = new Set(hidden.map(serializeCombination));
    return new Set(all.filter((k) => !away.has(k)));
}

/** The latest year of the rows, or undefined. */
export function latestYear(rows: TypingRow[]): number | undefined {
    let latest: number | undefined;
    for (const { year } of rows)
        if (latest === undefined || year > latest) latest = year;
    return latest;
}

/** Sampling years of the rows, newest first. */
export function yearsOf(rows: TypingRow[]): number[] {
    return Array.from(new Set(rows.map((r) => r.year))).sort((a, b) => b - a);
}
