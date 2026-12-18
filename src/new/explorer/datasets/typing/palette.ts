import { OTHER_SUBTYPES } from "./chartData";

/** CARTOColors "Prism" (#1953): one colour per subtype in rank order. */
const RANKED = [
    "#994E95",
    "#1D6996",
    "#38A6A5",
    "#0F8554",
    "#73AF48",
    "#EDAD08",
    "#E17C05",
    "#CC503E",
    "#94346E",
    "#6F4070",
];
const OTHER_COLOR = "#666666";

/** Organisms with their own palette: ranked colours, then the colour of the rest (STEC, #1996). */
const PALETTES: Record<string, { ranked: string[]; other: string }> = {
    STEC: {
        ranked: [
            "#4F6980",
            "#849DB1",
            "#A2CEAA",
            "#638B66",
            "#BFBB60",
            "#F47942",
            "#FBB04E",
            "#B66353",
            "#D7CE9F",
            "#B9AA97",
        ],
        other: "#7E756D",
    },
};

/** Subtypes that keep one colour whatever their rank, as in the BfR report's figures. */
const FIXED: Record<string, Record<string, string>> = {
    "Enterococcus spp.": {
        "Enterococcus faecalis": "#1D6996",
        "Enterococcus faecium": "#EDAD08",
    },
    MRSA: {
        "CC398 t011": "#38A6A5",
        "CC398 t034": "#1D6996",
        "other CC398": "#994E95",
        "andere CC398": "#994E95",
        "non CC398": "#CC503E",
    },
    "Campylobacter spp.": {
        "C. coli": "#CC503E",
        "C. jejuni": "#1D6996",
        "C. lari": "#EDAD08",
    },
    "Listeria monocytogenes": {
        IIa: "#EDAD08",
        IIb: "#E17C05",
        IIc: "#73AF48",
        IVa: "#38A6A5",
        IVb: "#1D6996",
    },
};

/**
 * The fill of each legend entry: a fixed colour where the organism has one, otherwise the next
 * colour of its palette that no fixed subtype holds; grey for the lumped subtypes.
 */
export function legendColors(legend: string[], kind: string): string[] {
    const fixed = FIXED[kind] ?? {};
    const palette = PALETTES[kind] ?? { ranked: RANKED, other: OTHER_COLOR };
    const reserved = new Set(Object.values(fixed));
    const free = palette.ranked.filter((color) => !reserved.has(color));
    let next = 0;
    return legend.map((subtype) => {
        if (subtype === OTHER_SUBTYPES) return palette.other;
        return fixed[subtype] ?? free[next++ % free.length];
    });
}

/** Subtypes that are species and set in italics (Campylobacter, Enterococcus). */
export const ITALIC_SUBTYPES = ["Campylobacter spp.", "Enterococcus spp."];

/** Short key of an organism for locale lookups (`typing.axis.<slug>`, `typing.other.<slug>`). */
export function kindSlug(kind: string): string {
    switch (kind) {
        case "Salmonella spp.":
            return "salmonella";
        case "Campylobacter spp.":
            return "campylobacter";
        case "Listeria monocytogenes":
            return "listeria";
        case "MRSA":
            return "mrsa";
        case "STEC":
            return "stec";
        case "Enterococcus spp.":
            return "enterococcus";
        default:
            return "default";
    }
}
