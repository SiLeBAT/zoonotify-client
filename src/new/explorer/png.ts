/** The pieces every chart PNG is drawn from (title, the chart's SVG, legend, "generated on" line). */

export const FONT = 'Roboto, system-ui, "Helvetica Neue", Arial, sans-serif';
/** Padding around the drawing, in CSS pixels. */
export const PNG_PAD = 16;
/** Pixel ratio of the file (2 = sharp on retina). */
export const PNG_SCALE = 2;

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

/** The chart's SVG as an image (cloned, sized and given the page font so it draws standalone). */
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

/** A 2D context for measuring text before the canvas is sized. */
export function probeContext(): CanvasRenderingContext2D {
    const probe = document.createElement("canvas").getContext("2d");
    if (!probe) throw new Error("No canvas.");
    return probe;
}

/** The canvas encoded as a PNG file. */
export const canvasToPng = (canvas: HTMLCanvasElement): Promise<Blob> =>
    new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error("No image."))),
            "image/png"
        )
    );
