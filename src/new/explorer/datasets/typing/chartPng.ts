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
    const pad = 16;
    const width = Math.max(Math.round(rect.width) + 2 * pad, 480);
    const scale = 2;
    const probe = document.createElement("canvas").getContext("2d");
    if (!probe) throw new Error("No canvas.");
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
    const titleHeight = 40;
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
    ctx.fillText(texts.title, pad, pad + 18);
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
