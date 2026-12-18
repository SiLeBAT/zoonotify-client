import fs from "fs";
import path from "path";
import { NEW_NAMESPACES } from "../namespaces";

const LOCALES = path.resolve(__dirname, "../../../locales");
const LANGUAGES = ["de", "en"] as const;

type Json = string | { [key: string]: Json };

/** "a.b.c" for every leaf of a nested catalogue. */
function leaves(node: Json, prefix = ""): [string, string][] {
    if (typeof node === "string") return [[prefix, node]];
    return Object.entries(node).flatMap(([key, value]) =>
        leaves(value, prefix ? `${prefix}.${key}` : key)
    );
}

const read = (language: string, file: string): [string, string][] =>
    leaves(
        JSON.parse(
            fs.readFileSync(path.join(LOCALES, language, "new", file), "utf8")
        )
    );

const filesOf = (language: string): string[] =>
    fs.readdirSync(path.join(LOCALES, language, "new")).sort();

describe("new-frontend locale files", () => {
    it("have the same files in German and English", () => {
        expect(filesOf("de")).toEqual(filesOf("en"));
    });

    it("hold exactly the namespaces the app loads", () => {
        const expected = NEW_NAMESPACES.map(
            (name) => `${name.replace(/^new\//, "")}.json`
        ).sort();
        expect(filesOf("de")).toEqual(expected);
    });

    it.each(filesOf("de"))("%s has the same keys in both languages", (file) => {
        const keys = (language: string): string[] =>
            read(language, file)
                .map(([key]) => key)
                .sort();
        expect(keys("de")).toEqual(keys("en"));
    });

    it.each(LANGUAGES.flatMap((l) => filesOf(l).map((f) => [l, f])))(
        "%s/new/%s has no empty value",
        (language, file) => {
            const empty = read(language, file)
                .filter(([, value]) => value.trim() === "")
                .map(([key]) => key);
            expect(empty).toEqual([]);
        }
    );
});
