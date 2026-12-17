import { ExportFile } from "../../model";
import { wrapText } from "../prevalence/chart/png";
import { ChartLegendEntry } from "./TypingBarChart";

const FONT = 'Roboto, system-ui, "Helvetica Neue", Arial, sans-serif';

/** `zoonotify-typing-salmonella-spp-2025-2026-12-17.png` */
export const pngFilename = (
    organism: string,
    year: number,
    now: Date
): string =>
    `zoonotify-typing-${organism
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")}-${year}-${now.toISOString().slice(0, 10)}.png`;

export interface TypingPngTexts {
    title: string;
    generatedOn: string;
}

export const PNG_PAD = 16;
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

const loadSvg = (svg: SVGSVGElement): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
        const clone = svg.cloneNode(true) as SVGSVGElement;
        const { width, height } = svg.getBoundingClientRect();
        clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        clone.setAttribute("width", String(width));
        clone.setAttribute("height", String(height));
        clone.setAttribute("style", `font-family: ${FONT}`);
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () =>
            reject(new Error("The chart could not be drawn."));
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
            new XMLSerializer().serializeToString(clone)
        )}`;
    });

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
    const scale = 2;
    const probe = document.createElement("canvas").getContext("2d");
    if (!probe) throw new Error("No canvas.");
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

    const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error("No image."))),
            "image/png"
        )
    );
    return { filename: pngFilename(organism, year, now), blob };
}
