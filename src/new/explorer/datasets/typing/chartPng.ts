import React from "react";
import { ExportFile } from "../../model";
import { ChartSvg, ChartSvgProps } from "./ChartSvg";

/** Width of the exported picture; the SVG lays itself out for it. */
export const PNG_WIDTH = 1000;
const SCALE = 2;

/** The chart as a PNG: the same SVG the page shows, rendered at PNG_WIDTH and rasterised at 2x. */
export async function chartToPng(
    props: Omit<ChartSvgProps, "width">,
    filename: string
): Promise<ExportFile> {
    // Loaded on demand: only the PNG button needs the server renderer.
    const { renderToStaticMarkup } = await import("react-dom/server");
    const markup = renderToStaticMarkup(
        React.createElement(ChartSvg, { ...props, width: PNG_WIDTH })
    );
    const height = Number(/height="([\d.]+)"/.exec(markup)?.[1] ?? 0);
    const svgBlob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    try {
        const image = new Image();
        await new Promise<void>((resolve, reject) => {
            image.onload = () => resolve();
            image.onerror = () =>
                reject(new Error("The chart could not be drawn."));
            image.src = url;
        });
        const canvas = document.createElement("canvas");
        canvas.width = PNG_WIDTH * SCALE;
        canvas.height = Math.ceil(height * SCALE);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("No canvas.");
        context.scale(SCALE, SCALE);
        context.drawImage(image, 0, 0, PNG_WIDTH, height);
        const blob = await new Promise<Blob>((resolve, reject) =>
            canvas.toBlob(
                (b) => (b ? resolve(b) : reject(new Error("No PNG."))),
                "image/png"
            )
        );
        return { filename, blob };
    } finally {
        URL.revokeObjectURL(url);
    }
}
