import React from "react";
import { render } from "@testing-library/react";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import { Markdown } from "../Markdown";
import { remapHeadingLevels } from "../headings";
import explanationsEn from "./fixtures/explanations-prod-en.json";
import welcomeEn from "./fixtures/welcome-prod-en.json";
import amuEn from "./fixtures/amu-page-prod-en.json";

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: "en",
        fallbackLng: false,
        resources: { en: { "new/Markdown": { newTab: "x", table: "t" } } },
    });
});

describe("remapHeadingLevels", () => {
    it.each([
        [[1, 2, 3], 2, [2, 3, 4]],
        [[2, 4, 4, 2], 2, [2, 3, 3, 2]],
        [[3, 2, 3], 2, [2, 2, 3]],
        [[1, 6, 6], 5, [5, 6, 6]],
        [[], 2, []],
    ])("%p from %i gives %p", (levels, start, expected) => {
        expect(remapHeadingLevels(levels, start)).toEqual(expected);
    });
});

const headingLevels = (text: string, headingStart?: number): number[] => {
    const { container } = render(
        <MemoryRouter>
            <Markdown headingStart={headingStart}>{text}</Markdown>
        </MemoryRouter>
    );
    return Array.from(container.querySelectorAll("h1,h2,h3,h4,h5,h6")).map(
        (h) => Number(h.tagName[1])
    );
};

const expectOutline = (levels: number[], start: number): void => {
    expect(levels.length).toBeGreaterThan(0);
    expect(Math.min(...levels)).toBe(start);
    const jumps = levels.filter(
        (level, i) => i > 0 && level > levels[i - 1] + 1
    );
    expect(jumps).toEqual([]);
};

describe("Markdown headings", () => {
    // eslint-disable-next-line jest/expect-expect -- asserted in expectOutline
    it("never makes an h1 or skips a level in production's texts", () => {
        const texts = [
            explanationsEn.data
                .map((e: { description: string }) => e.description)
                .join("\n\n"),
            welcomeEn.data.content,
            amuEn.data.description,
        ];
        for (const text of texts) expectOutline(headingLevels(text), 2);
    });

    // eslint-disable-next-line jest/expect-expect -- asserted in expectOutline
    it("starts at headingStart", () => {
        expectOutline(headingLevels("# A\n\n#### B\n\n# C", 3), 3);
        expect(headingLevels("# A\n\n#### B\n\n# C", 3)).toEqual([3, 4, 3]);
    });

    it("rewrites headings written as HTML", () => {
        expect(headingLevels("<h1>A</h1>\n\n<h4>B</h4>")).toEqual([2, 3]);
    });
});
