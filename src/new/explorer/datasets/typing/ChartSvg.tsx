import React, { ReactElement } from "react";

/** One drawn bar: a combination, its N and the share (percent) of each legend entry. */
export interface ChartBar {
    key: string;
    label: string;
    n: number;
    /** Isolates per legend entry, same order as the legend. */
    counts: number[];
    /** Percent per legend entry. */
    shares: number[];
}

export interface ChartLegendEntry {
    name: string;
    color: string;
    italic: boolean;
}

export interface ChartSvgProps {
    width: number;
    /** Shown at the top (PNG export); leave empty on screen, where the page has its own heading. */
    title?: string;
    /** The x-axis title; `<i>…</i>` marks italic runs. */
    axisTitle: string;
    legend: ChartLegendEntry[];
    bars: ChartBar[];
    /** Accessible name of the figure. */
    label: string;
    /** Hover text of a segment, already localised (share in percent, unrounded). */
    segmentTitle: (name: string, count: number, share: number) => string;
    /** "N = 123" */
    nLabel: (n: number) => string;
}

const FONT = "Arial, Helvetica, sans-serif";
const CHAR = 6.7; // average glyph width at 13 px
const PAD = 14;
const BAR_H = 26;
const LINE_H = 17;
const GAP = 16;
const AXIS_H = 26;

/** Greedy word wrap by estimated text width. */
export function wrap(text: string, maxChars: number): string[] {
    const lines: string[] = [];
    let line = "";
    for (const word of text.split(" ")) {
        if (line && line.length + 1 + word.length > maxChars) {
            lines.push(line);
            line = word;
        } else line = line ? `${line} ${word}` : word;
    }
    if (line) lines.push(line);
    return lines;
}

function Italic({ text }: { text: string }): ReactElement {
    const parts = text.split(/<i>(.*?)<\/i>/);
    return (
        <>
            {parts.map((part, i) =>
                i % 2 === 1 ? (
                    <tspan key={i} fontStyle="italic">
                        {part}
                    </tspan>
                ) : (
                    part
                )
            )}
        </>
    );
}

/**
 * Horizontal 100 % stacked bars, one per combination. Plain SVG with no layout engine behind it,
 * so the same element is the screen chart and (rendered to a string) the PNG. The combination's
 * name sits above its bar, so the chart reads the same at 340 px and at 1000 px.
 */
export function ChartSvg({
    width,
    title,
    axisTitle,
    legend,
    bars,
    label,
    segmentTitle,
    nLabel,
}: ChartSvgProps): ReactElement {
    const plotW = Math.max(120, width - 2 * PAD);
    const maxChars = Math.max(12, Math.floor(plotW / CHAR));
    let y = PAD;
    const titleLines = title ? wrap(title, Math.floor(plotW / 8)) : [];
    const titleY = y;
    y += titleLines.length * 22 + (titleLines.length ? 8 : 0);

    // bars
    const rows = bars.map((bar) => {
        const lines = wrap(`${bar.label}, ${nLabel(bar.n)}`, maxChars);
        const top = y;
        y += lines.length * LINE_H + 4;
        const barY = y;
        y += BAR_H + GAP;
        return { bar, lines, top, barY };
    });
    const plotBottom = y - GAP + 6;
    const axisY = plotBottom;
    y = axisY + AXIS_H;
    const axisTitleLines = wrap(
        axisTitle.replace(/<\/?i>/g, ""),
        Math.floor(plotW / CHAR)
    );
    const axisTitleY = y;
    y += axisTitleLines.length * LINE_H + 12;

    // legend, wrapped into rows
    const legendItems: { x: number; y: number; entry: ChartLegendEntry }[] = [];
    let lx = PAD;
    const legendTop = y;
    let ly = legendTop;
    for (const entry of legend) {
        const w = 18 + entry.name.length * CHAR + 18;
        if (lx > PAD && lx + w > width - PAD) {
            lx = PAD;
            ly += 22;
        }
        legendItems.push({ x: lx, y: ly, entry });
        lx += w;
    }
    const height = legend.length ? ly + 22 + PAD : y + PAD;

    const x = (percent: number): number => PAD + (plotW * percent) / 100;
    const ticks = [0, 20, 40, 60, 80, 100];

    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={label}
            fontFamily={FONT}
            fontSize={13}
        >
            <rect width={width} height={height} fill="#ffffff" />
            {titleLines.map((line, i) => (
                <text
                    key={i}
                    x={PAD}
                    y={titleY + 16 + i * 22}
                    fontSize={17}
                    fontWeight={700}
                    fill="#1a1a1a"
                >
                    {line}
                </text>
            ))}
            {ticks.map((tick) => (
                <line
                    key={tick}
                    x1={x(tick)}
                    x2={x(tick)}
                    y1={rows.length ? rows[0].top : axisY}
                    y2={axisY}
                    stroke="#d9d9d9"
                    strokeDasharray="3 3"
                />
            ))}
            {rows.map(({ bar, lines, top, barY }) => {
                let at = 0;
                return (
                    <g key={bar.key}>
                        {lines.map((line, i) => (
                            <text
                                key={i}
                                x={PAD}
                                y={top + 13 + i * LINE_H}
                                fill="#1a1a1a"
                            >
                                {line}
                            </text>
                        ))}
                        {bar.shares.map((share, i) => {
                            if (share <= 0) return null;
                            const start = at;
                            at += share;
                            return (
                                <rect
                                    key={legend[i].name}
                                    x={x(start)}
                                    y={barY}
                                    width={Math.max(0, x(at) - x(start))}
                                    height={BAR_H}
                                    fill={legend[i].color}
                                    stroke="#ffffff"
                                    strokeWidth={0.5}
                                >
                                    <title>
                                        {segmentTitle(
                                            legend[i].name,
                                            bar.counts[i],
                                            share
                                        )}
                                    </title>
                                </rect>
                            );
                        })}
                    </g>
                );
            })}
            {ticks.map((tick) => (
                <text
                    key={tick}
                    x={x(tick)}
                    y={axisY + 16}
                    textAnchor="middle"
                    fill="#595959"
                >
                    {tick}
                </text>
            ))}
            {axisTitleLines.map((line, i) => (
                <text
                    key={i}
                    x={PAD + plotW / 2}
                    y={axisTitleY + 13 + i * LINE_H}
                    textAnchor="middle"
                    fill="#595959"
                >
                    {i === 0 && axisTitleLines.length === 1 ? (
                        <Italic text={axisTitle} />
                    ) : (
                        line
                    )}
                </text>
            ))}
            {legendItems.map(({ x: ix, y: iy, entry }) => (
                <g key={entry.name}>
                    <rect
                        x={ix}
                        y={iy}
                        width={13}
                        height={13}
                        fill={entry.color}
                    />
                    <text
                        x={ix + 19}
                        y={iy + 11}
                        fill="#1a1a1a"
                        fontStyle={entry.italic ? "italic" : "normal"}
                    >
                        {entry.name}
                    </text>
                </g>
            ))}
        </svg>
    );
}
