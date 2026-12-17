import { ExportFile } from "../../../model";
import { SERIES_COLORS, SERIES_DASHES, slugOf } from "./series";

/** `zoonotify-prevalence-salmonella-spp-2026-12-17.png` */
export const pngFilename = (organism: string, now: Date): string =>
    `zoonotify-prevalence-${slugOf(organism)}-${now
        .toISOString()
        .slice(0, 10)}.png`;

/** Breaks `text` into lines no wider than `maxWidth` (words are not split). */
export function wrapText(
    text: string,
    maxWidth: number,
    measure: (s: string) => number
): string[] {
    const lines: string[] = [];
    let line = "";
    for (const word of text.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (line && measure(next) > maxWidth) {
            lines.push(line);
            line = word;
        } else line = next;
    }
    if (line) lines.push(line);
    return lines;
}

export interface PngTexts {
    title: string;
    /** Legend marks are solid for bars; lines keep their dash patterns (default). */
    solidMarks?: boolean;
    generatedOn: string;
    legendTitle: string;
}

export const FONT = 'Roboto, system-ui, "Helvetica Neue", Arial, sans-serif';

export const loadSvg = (svg: SVGSVGElement): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
        const clone = svg.cloneNode(true) as SVGSVGElement;
        const { width, height } = svg.getBoundingClientRect();
        clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        clone.setAttribute("width", String(width));
        clone.setAttribute("height", String(height));
        clone.setAttribute("style", `font-family: ${FONT}`);
        const text = new XMLSerializer().serializeToString(clone);
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () =>
            reject(new Error("The chart could not be drawn."));
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
            text
        )}`;
    });

/**
 * The PNG: a title, the chart exactly as drawn, the legend and a "generated on" line, on white.
 * The SVG is drawn from the DOM, so what the visitor sees is what they get.
 */
export async function buildChartPng(
    container: HTMLElement,
    organism: string,
    picks: { label: string }[],
    texts: PngTexts,
    now: Date = new Date(),
    fileKind = "prevalence"
): Promise<ExportFile> {
    const svg = container.querySelector<SVGSVGElement>("svg.recharts-surface");
    if (!svg) throw new Error("No chart to download.");
    const image = await loadSvg(svg);
    const chartWidth = svg.getBoundingClientRect().width;
    const chartHeight = svg.getBoundingClientRect().height;
    const pad = 16;
    const width = Math.max(Math.round(chartWidth) + 2 * pad, 480);
    const scale = 2;
    const probe = document.createElement("canvas").getContext("2d");
    if (!probe) throw new Error("No canvas.");
    probe.font = `14px ${FONT}`;
    const legend = picks.map((s) =>
        wrapText(
            s.label,
            width - 2 * pad - 44,
            (x) => probe.measureText(x).width
        )
    );
    const legendHeight = legend.reduce((sum, l) => sum + l.length * 18 + 6, 0);
    const titleHeight = 40;
    const height = titleHeight + chartHeight + 28 + legendHeight + 34 + pad;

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
    ctx.drawImage(image, pad, titleHeight, chartWidth, chartHeight);

    let y = titleHeight + chartHeight + 28;
    ctx.font = `14px ${FONT}`;
    picks.forEach((_, i) => {
        ctx.strokeStyle = SERIES_COLORS[i];
        ctx.lineWidth = 3;
        const dash = texts.solidMarks ? undefined : SERIES_DASHES[i];
        ctx.setLineDash(dash ? dash.split(" ").map(Number) : []);
        ctx.beginPath();
        ctx.moveTo(pad, y - 5);
        ctx.lineTo(pad + 28, y - 5);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#10202e";
        legend[i].forEach((line, j) => {
            ctx.fillText(line, pad + 40, y + j * 18);
        });
        y += legend[i].length * 18 + 6;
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
    return {
        filename: pngFilename(organism, now).replace(
            "zoonotify-prevalence-",
            `zoonotify-${fileKind}-`
        ),
        blob,
    };
}
