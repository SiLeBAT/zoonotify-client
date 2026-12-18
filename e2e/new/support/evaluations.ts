import fs from "fs";
import path from "path";
import { Page } from "@playwright/test";
import { CmsRecording, recorded } from "./cms";

/** A recorded evaluation as the CMS sent it (only what the specs read). */
export interface RecordedEvaluation {
    title: string;
    division: string;
    microorganism: string;
    diagramType: string;
    diagram?: { url: string } | null;
    csv_data?: { url: string } | null;
}

/** Evaluations of a language that the page shows (title, files and the rest present). */
export function recordedEvaluations(
    language: "de" | "en"
): RecordedEvaluation[] {
    const body = JSON.parse(
        fs.readFileSync(
            path.resolve(
                __dirname,
                "..",
                "recorded",
                `evaluations-${language}.json`
            ),
            "utf8"
        )
    ) as { data: RecordedEvaluation[] };
    return body.data.filter((row) => row.diagram?.url && row.csv_data?.url);
}

/** The evaluations and the "How to" text, both languages. */
export function evaluationsRecordings(): CmsRecording[] {
    return (["de", "en"] as const).flatMap((locale) => [
        recorded("/api/evaluations", `evaluations-${locale}`, 200, { locale }),
        recorded(
            "/api/evaluation-information",
            `evaluation-information-${locale}`,
            200,
            { locale }
        ),
    ]);
}

const PIXEL =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

/** The diagrams live on the CMS host under /uploads/: answer them with a one-pixel PNG. */
export async function serveUploads(page: Page): Promise<void> {
    await page.route("**/uploads/**", (route) =>
        route.fulfill({
            status: 200,
            contentType: "image/png",
            body: Buffer.from(PIXEL, "base64"),
        })
    );
}
