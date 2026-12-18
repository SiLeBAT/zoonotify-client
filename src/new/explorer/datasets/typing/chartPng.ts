import { ExportFile } from "../../model";
import { chartPngName } from "../../exportNames";
import {
    canvasToPng,
    FONT,
    loadSvg,
    PNG_PAD,
    PNG_SCALE,
    probeContext,
    wrapText,
} from "../../png";
import { ChartLegendEntry } from "./TypingBarChart";

export interface TypingPngTexts {
    title: string;
    generatedOn: string;
}

const TITLE_LINE = 24;

/** Lines of the title and the height they take above the chart (never less than one line). */
export function titleLayout(
    title: string,
    chartWidth: number,
    measure: (s: string) => number
): { width: number; lines: string[]; height: number } {
    const width = Math.max(Math.round(chartWidth) + 2 * PNG_PAD, 480);
    const lines = wrapText(title, width - 2 * PNG_PAD, measure);
    return { width, lines, height: PNG_PAD + lines.length * TITLE_LINE + 6 };
}

/**
 * The PNG, the way Prevalence does it: a title, the chart exactly as drawn (its SVG is taken
 * from the DOM), the legend and a "generated on" line, on white.
 */
export async function buildTypingPng(
    container: HTMLElement,
    organism: string,
    year: number,
    legend: ChartLegendEntry[],
    texts: TypingPngTexts,
    now: Date = new Date()
): Promise<ExportFile> {
    const svg = container.querySelector<SVGSVGElement>("svg.recharts-surface");
    if (!svg) throw new Error("No chart to download.");
    const image = await loadSvg(svg);
    const rect = svg.getBoundingClientRect();
    const pad = PNG_PAD;
    const scale = PNG_SCALE;
    const probe = probeContext();
    probe.font = `bold 18px ${FONT}`;
    const {
        width,
        lines: titleLines,
        height: titleHeight,
    } = titleLayout(texts.title, rect.width, (s) => probe.measureText(s).width);
    probe.font = `14px ${FONT}`;
    const legendLines = legend.map((entry) =>
        wrapText(
            entry.name,
            width - 2 * pad - 44,
            (s) => probe.measureText(s).width
        )
    );
    const legendHeight = legendLines.reduce(
        (sum, l) => sum + l.length * 18 + 6,
        0
    );
    const height = titleHeight + rect.height + 20 + legendHeight + 34 + pad;

    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = Math.ceil(height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No canvas.");
    ctx.scale(scale, scale);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#10202e";
    ctx.font = `bold 18px ${FONT}`;
    titleLines.forEach((line, i) =>
        ctx.fillText(line, pad, pad + 18 + i * TITLE_LINE)
    );
    ctx.drawImage(image, pad, titleHeight, rect.width, rect.height);

    let y = titleHeight + rect.height + 20;
    ctx.font = `14px ${FONT}`;
    legend.forEach((entry, i) => {
        ctx.fillStyle = entry.color;
        ctx.fillRect(pad, y - 11, 14, 14);
        ctx.fillStyle = "#10202e";
        legendLines[i].forEach((line, j) =>
            ctx.fillText(line, pad + 24, y + j * 18)
        );
        y += legendLines[i].length * 18 + 6;
    });
    ctx.fillStyle = "#566676";
    ctx.font = `12px ${FONT}`;
    ctx.fillText(texts.generatedOn, pad, height - pad);

    const blob = await canvasToPng(canvas);
    return { filename: chartPngName("typing", organism, now, year), blob };
}
