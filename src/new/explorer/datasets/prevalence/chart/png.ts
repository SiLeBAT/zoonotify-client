import { ExportFile } from "../../../model";
import { chartPngName } from "../../../exportNames";
import {
    canvasToPng,
    drawLogo,
    FONT,
    loadLogo,
    PngLogo,
    loadSvg,
    PNG_PAD,
    PNG_SCALE,
    probeContext,
    widthForTitle,
    wrapText,
} from "../../../png";
import { SERIES_COLORS, SERIES_DASHES } from "./series";

export interface PngTexts {
    title: string;
    /** Legend marks are solid for bars; lines keep their dash patterns (default). */
    solidMarks?: boolean;
    generatedOn: string;
    /** The BfR logo at the top right, as on the current frontend's chart PNGs. */
    logo?: PngLogo;
}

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
    name = "prevalence"
): Promise<ExportFile> {
    const svg = container.querySelector<SVGSVGElement>("svg.recharts-surface");
    if (!svg) throw new Error("No chart to download.");
    const image = await loadSvg(svg);
    const chartWidth = svg.getBoundingClientRect().width;
    const chartHeight = svg.getBoundingClientRect().height;
    const pad = PNG_PAD;
    const scale = PNG_SCALE;
    const probe = probeContext();
    const logo = texts.logo ? await loadLogo(texts.logo) : null;
    probe.font = `bold 18px ${FONT}`;
    const width = Math.max(
        Math.round(chartWidth) + 2 * pad,
        480,
        Math.ceil(widthForTitle(probe.measureText(texts.title).width, logo))
    );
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
    drawLogo(ctx, logo, width);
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

    const blob = await canvasToPng(canvas);
    return { filename: chartPngName(name, organism, now), blob };
}
