/**
 * Shared by the AMR chart tests (#1971). Lives outside `__tests__` because
 * jest's testRegex runs every file under `__tests__` as a test.
 */
import en from "../../../../locales/en/Antibiotic.json";
import de from "../../../../locales/de/Antibiotic.json";
import type { ResistanceApiItem } from "../resistanceHelpers";

// jsdom has no ResizeObserver, which recharts' ResponsiveContainer needs. The
// SVG itself is not under test: it draws nothing measurable in jsdom anyway.
class NoopResizeObserver {
    observe(): void {}

    unobserve(): void {}

    disconnect(): void {}
}
globalThis.ResizeObserver ??= NoopResizeObserver;

// --- i18n: the real locale files, so a test also proves the strings exist ---

let language: "en" | "de" = "en";

export function setLanguage(lang: "en" | "de"): void {
    language = lang;
}

function translate(key: string, options?: Record<string, unknown>): string {
    const dict = (language === "de" ? de : en) as Record<string, string>;
    const template = dict[key] ?? key;
    return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
        String(options?.[name] ?? "")
    );
}

/** Factory body for `jest.mock("react-i18next", …)`. */
export const reactI18nextMock = {
    useTranslation: () => ({
        t: translate,
        i18n: {
            get language() {
                return language;
            },
            changeLanguage: jest.fn(),
        },
    }),
};

// --- Download boundary: JSZip collects the files instead of zipping them ---

const zipFiles = new Map<string, string>();

class FakeJSZip {
    file(name: string, content: string): this {
        zipFiles.set(name, content);
        return this;
    }

    async generateAsync(): Promise<Blob> {
        return new Blob([]);
    }
}

/** Factory body for `jest.mock("jszip", …)`. */
export const jsZipMock = { __esModule: true, default: FakeJSZip };

/** Call in `beforeEach`: forgets earlier downloads and stubs the browser's save. */
export function resetDownloads(): void {
    zipFiles.clear();
    URL.createObjectURL = jest.fn(() => "blob:test");
    URL.revokeObjectURL = jest.fn();
    jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
        () => undefined
    );
}

/** The downloaded CSV whose file name contains `marker`, as rows of fields. */
export function downloadedCsv(marker: string): string[][] {
    const name = Array.from(zipFiles.keys()).find(
        (n) => n.includes(marker) && n.endsWith(".csv")
    );
    if (!name) throw new Error(`no CSV matching "${marker}" was downloaded`);
    const sep = marker.includes("dot") ? ";" : ",";
    return parseCsv((zipFiles.get(name) ?? "").replace(/^﻿/, ""), sep);
}

function parseCsv(text: string, sep: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let field = "";
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (quoted) {
            if (c === '"' && text[i + 1] === '"') {
                field += '"';
                i++;
            } else if (c === '"') {
                quoted = false;
            } else {
                field += c;
            }
        } else if (c === '"') {
            quoted = true;
        } else if (c === sep) {
            row.push(field);
            field = "";
        } else if (c === "\n") {
            row.push(field);
            rows.push(row);
            row = [];
            field = "";
        } else {
            field += c;
        }
    }
    row.push(field);
    rows.push(row);
    return rows;
}

// --- Rows as the CMS delivers them to the Trend and Substance Graphs ---

let nextId = 1;
const relation = (
    name: string
): { id: number; name: string; documentId: string } => ({
    id: nextId++,
    name,
    documentId: name,
});

export function resistanceRow(fields: {
    year: number;
    substance: string;
    matrix: string;
    rate: number;
    tested: number;
    resistant: number;
    ci: [number, number];
}): ResistanceApiItem {
    return {
        id: nextId++,
        samplingYear: fields.year,
        superCategorySampleOrigin: relation("Animal"),
        sampleOrigin: relation("Broiler"),
        samplingStage: relation("Slaughterhouse"),
        matrixGroup: relation("Faeces"),
        matrix: relation(fields.matrix),
        antimicrobialSubstance: relation(fields.substance),
        specie: null,
        resistenzrate: fields.rate,
        anzahlGetesteterIsolate: fields.tested,
        anzahlResistenterIsolate: fields.resistant,
        minKonfidenzintervall: fields.ci[0],
        maxKonfidenzintervall: fields.ci[1],
    };
}

// --- Reading the on-screen table ---

/** Header row then body rows, as the text of each cell. */
export function tableCells(table: HTMLElement): string[][] {
    return Array.from(table.querySelectorAll("tr")).map((tr) =>
        Array.from(tr.querySelectorAll("th, td")).map(
            (cell) => cell.textContent ?? ""
        )
    );
}
