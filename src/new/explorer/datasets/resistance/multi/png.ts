import { ExportFile } from "../../../model";
import { FONT, loadSvg } from "../../prevalence/chart/png";
import { GROUP_COLORS } from "./bars";

export interface MultiPngTexts {
    title: string;
    generatedOn: string;
    /** Legend entries in scheme order. */
    legend: { code: number; label: string }[];
}

const slug = (s: string): string =>
    s
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

/** `zoonotify-multi-resistance-salmonella-spp-2024.png` */
export const multiPngFilename = (organism: string, year: number): string =>
    `zoonotify-multi-resistance-${slug(organism)}-${year}.png`;

/** The PNG: a title, the chart exactly as drawn, the legend and a "generated on" line, on white. */
export async function buildMultiPng(
    container: HTMLElement,
    organism: string,
    year: number,
    texts: MultiPngTexts
): Promise<ExportFile> {
    const svg = container.querySelector<SVGSVGElement>("svg.recharts-surface");
    if (!svg) throw new Error("No chart to download.");
    const image = await loadSvg(svg);
    const box = svg.getBoundingClientRect();
    const pad = 16;
    const width = Math.max(Math.round(box.width) + 2 * pad, 480);
    const scale = 2;
    const probe = document.createElement("canvas").getContext("2d");
    if (!probe) throw new Error("No canvas.");
    probe.font = `14px ${FONT}`;

    // Legend entries flow left to right and wrap.
    const placed: { x: number; y: number; label: string; code: number }[] = [];
    let x = pad;
    let line = 0;
    for (const entry of texts.legend) {
        const w = 24 + probe.measureText(entry.label).width + 16;
        if (x > pad && x + w > width - pad) {
            x = pad;
            line += 1;
        }
        placed.push({ x, y: line * 22, ...entry });
        x += w;
    }
    const titleHeight = 40;
    const legendTop = titleHeight + box.height + 12;
    const height = legendTop + (line + 1) * 22 + 34 + pad;

    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No canvas.");
    ctx.scale(scale, scale);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#10202e";
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(texts.title, pad, pad + 18);
    ctx.drawImage(image, pad, titleHeight, box.width, box.height);

    ctx.font = `14px ${FONT}`;
    for (const item of placed) {
        const top = legendTop + item.y;
        ctx.fillStyle = GROUP_COLORS[item.code];
        ctx.fillRect(item.x, top, 14, 14);
        ctx.fillStyle = "#10202e";
        ctx.fillText(item.label, item.x + 22, top + 12);
    }
    ctx.fillStyle = "#566676";
    ctx.font = `12px ${FONT}`;
    ctx.fillText(texts.generatedOn, pad, height - pad);

    const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error("No image."))),
            "image/png"
        )
    );
    return { filename: multiPngFilename(organism, year), blob };
}
