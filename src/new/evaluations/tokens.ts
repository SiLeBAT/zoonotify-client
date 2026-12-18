/** The six coded filters of the evaluations, in the order they are written to the URL. */
export const FILTER_KEYS = [
    "division",
    "microorganism",
    "category",
    "productionType",
    "matrix",
    "diagramType",
] as const;

export type FilterKey = (typeof FILTER_KEYS)[number];

/**
 * The coded values per filter (the CMS enums), in list order. `division` order is also the order
 * of the result groups: feed, animals, food, multiple.
 */
export const TOKENS: Record<FilterKey, readonly string[]> = {
    division: ["FUTTERMITTEL", "TIERE", "LEBENSMITTEL", "MULTIPLE"],
    microorganism: [
        "E_COLI",
        "CAMPYLOBACTER_SPP",
        "ESBL_AMPC_E_COLI",
        "LISTERIA_MONOCYTOGENES",
        "MRSA",
        "SALMONELLA_SPP",
        "STEC",
        "CARBA_E_COLI",
        "ENTEROCOCCUS_SPP",
    ],
    category: ["HUHN", "PUTE", "SCHWEIN", "RIND", "DIVERSE"],
    productionType: [
        "LEGEHENNEN",
        "MASTHAEHNCHEN",
        "MASTKALB_JUNGRIND",
        "MASTRIND",
        "MASTPUTEN",
        "MASTSCHWEIN",
        "RIND",
        "ZUCHTHUEHNER_LEGE_UND_MASTLINIE",
        "MILCHRIND",
        "DIVERSE",
    ],
    matrix: [
        "BLINDDARMINHALT",
        "FRISCHES_FLEISCH",
        "HACKFLEISCH",
        "KOT_STAUB",
        "SCHLACHTKOERPER",
        "HALS_HAUT",
        "MILCH",
        "MULTIPLE",
    ],
    diagramType: ["MDR", "ERREGERCHARAK", "SUBSTANZ_GRAPH", "TREND_DIAGRAMM"],
};

/** Codes old links may carry that mean another code (the current frontend misspelt Listeria). */
export const TOKEN_ALIASES: Record<string, string> = {
    LISTERIS_MONOCYTOGENES: "LISTERIA_MONOCYTOGENES",
};
