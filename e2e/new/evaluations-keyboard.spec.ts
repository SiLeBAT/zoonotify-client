import evaluationsDe from "../../src/locales/de/new/Evaluations.json";
import evaluationsEn from "../../src/locales/en/new/Evaluations.json";
import { evaluationsRecordings, serveUploads } from "./support/evaluations";
import { activateByKeyboard, tabTo } from "./support/keyboard";
import { inBothLanguages } from "./support/languages";
import { test, expect } from "./support/test";
import { visit } from "./support/visit";

const TEXT = { de: evaluationsDe, en: evaluationsEn } as const;

inBothLanguages("evaluations, keyboard only", (language) => {
    const text = TEXT[language];

    test("narrow by division and organism, open an evaluation, open its diagram", async ({
        page,
        cms,
        viewport,
    }) => {
        test.setTimeout(120_000);
        test.skip(
            (viewport?.width ?? 1280) < 900,
            "the keyboard path uses the rail of the wide layout"
        );
        await cms.serve(evaluationsRecordings());
        await serveUploads(page);
        await visit(page, "evaluations", language);
        const rail = page.getByRole("complementary");
        const box = (group: string, name: string) =>
            rail
                .getByRole("group", { name: group })
                .getByRole("checkbox", { name: new RegExp(`^${name}`) });
        const division = (name: string) => box(text.filters.division, name);
        const organism = (name: string) =>
            box(text.filters.microorganism, name);

        // Everything is selected: leave Feed and Multiple unselected by pressing Space on them.
        await tabTo(page, division(text.tokens.FUTTERMITTEL), 60);
        await page.keyboard.press("Space");
        await tabTo(page, division(text.tokens.MULTIPLE), 60);
        await page.keyboard.press("Space");
        await expect(page).toHaveURL(/division=TIERE,LEBENSMITTEL/);

        // Organism: only Salmonella.
        for (const other of [
            text.tokens.E_COLI,
            text.tokens.CAMPYLOBACTER_SPP,
            text.tokens.ESBL_AMPC_E_COLI,
            text.tokens.LISTERIA_MONOCYTOGENES,
            text.tokens.MRSA,
            text.tokens.STEC,
            text.tokens.CARBA_E_COLI,
            text.tokens.ENTEROCOCCUS_SPP,
        ]) {
            await tabTo(page, organism(other), 60);
            await page.keyboard.press("Space");
        }
        await expect(page).toHaveURL(/microorganism=SALMONELLA_SPP/);

        // Open the first evaluation and its diagram.
        const first = page
            .getByRole("article")
            .first()
            .getByRole("heading")
            .getByRole("button");
        await activateByKeyboard(page, first);
        await expect(first).toHaveAttribute("aria-expanded", "true");
        await activateByKeyboard(
            page,
            page.getByRole("button", { name: text.card.openDiagram }).first()
        );
        const dialog = page.getByRole("dialog");
        await expect(dialog.getByRole("img")).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
    });
});
