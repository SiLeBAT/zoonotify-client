import { ExportFile } from "../../../model";
import { chartPngName } from "../../../exportNames";
import {
    AMR_LOGO,
    canvasToPng,
    drawLogo,
    FONT,
    loadLogo,
    loadSvg,
    PNG_PAD,
    PNG_SCALE,
    probeContext,
    widthForTitle,
} from "../../../png";
import { GROUP_COLORS } from "./bars";

export interface MultiPngTexts {
    title: string;
    generatedOn: string;
    /** Legend entries in scheme order. */
    legend: { code: number; label: string }[];
}

/** The PNG: a title, the chart exactly as drawn, the legend and a "generated on" line, on white. */
export async function buildMultiPng(
    container: HTMLElement,
    organism: string,
    year: number,
    texts: MultiPngTexts,
    now: Date = new Date()
): Promise<ExportFile> {
    const svg = container.querySelector<SVGSVGElement>("svg.recharts-surface");
    if (!svg) throw new Error("No chart to download.");
    const image = await loadSvg(svg);
    const box = svg.getBoundingClientRect();
    const pad = PNG_PAD;
    const scale = PNG_SCALE;
    const probe = probeContext();
    const logo = await loadLogo(AMR_LOGO);
    probe.font = `bold 18px ${FONT}`;
    const width = Math.max(
        Math.round(box.width) + 2 * pad,
        480,
        Math.ceil(widthForTitle(probe.measureText(texts.title).width, logo))
    );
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
    drawLogo(ctx, logo, width);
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

    const blob = await canvasToPng(canvas);
    return {
        filename: chartPngName("multi-resistance", organism, now, year),
        blob,
    };
}
