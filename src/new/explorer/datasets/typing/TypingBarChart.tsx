import React, { ReactElement } from "react";
import {
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

/** One drawn bar: a combination, its N, the isolates and the share (percent) per legend entry. */
export interface ChartBar {
    key: string;
    label: string;
    n: number;
    counts: number[];
    shares: number[];
}

export interface ChartLegendEntry {
    name: string;
    color: string;
    italic: boolean;
}

export interface TypingBarChartProps {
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
    /** The element's width in px; decides how much room the combination names get. */
    width: number;
    /** Phone layout: each name sits above its bar, over the full width, not in a left column. */
    compact?: boolean;
}

const CHAR = 6.4; // average glyph width at 12 px
const LINE = 15;

/** Room for the combination names: a share of the width, capped; phones get less. */
export const labelWidth = (width: number): number =>
    width < 600
        ? Math.round(width * 0.42)
        : Math.min(380, Math.round(width * 0.38));

/** Bar thickness in the compact layout. */
const COMPACT_BAR = 22;
/** Gap between a compact name and the bar under it. */
const COMPACT_GAP = 4;
/** Width a compact name may use: the chart minus its margins. */
const compactTextWidth = (width: number): number => Math.max(120, width - 20);

/**
 * Compact band height: the bar is centred in its band, so the band holds the bar plus the
 * longest name (all lines of it) above and the same room below.
 */
export const compactRowHeight = (
    longestLines: number,
    barSize = COMPACT_BAR
): number => 2 * (longestLines * LINE + COMPACT_GAP) + barSize;

const textOf = (bar: ChartBar, nLabel: (n: number) => string): string =>
    `${bar.label}, ${nLabel(bar.n)}`;

/** Greedy wrap at plain spaces only: a non-breaking space (as in "N = 11") keeps its words together. */
export function linesOf(text: string, width: number): string[] {
    const maxChars = Math.max(1, Math.floor((width - 8) / CHAR));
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

/** The category tick: the combination's name, wrapped over as many lines as it needs. */
function NameTick({
    x = 0,
    y = 0,
    payload,
    width,
}: {
    x?: number;
    y?: number;
    payload?: { value: string };
    width: number;
}): ReactElement {
    const lines = linesOf(payload?.value ?? "", width);
    return (
        <text
            x={x - 6}
            y={y - ((lines.length - 1) * LINE) / 2}
            textAnchor="end"
            fill="#1a1a1a"
            fontSize={12}
        >
            {lines.map((line, i) => (
                <tspan key={i} x={x - 6} dy={i === 0 ? 4 : LINE}>
                    {line}
                </tspan>
            ))}
        </text>
    );
}

/** Compact category tick: the name over the full width, its last line just above the bar. */
function AboveBarTick({
    y = 0,
    payload,
    width,
}: {
    y?: number;
    payload?: { value: string };
    width: number;
}): ReactElement {
    const lines = linesOf(payload?.value ?? "", width);
    const last = y - COMPACT_BAR / 2 - COMPACT_GAP - 2;
    const first = last - (lines.length - 1) * LINE;
    return (
        <text textAnchor="start" fill="#1a1a1a" fontSize={12}>
            {lines.map((line, i) => (
                <tspan key={i} x={4} y={first + i * LINE}>
                    {line}
                </tspan>
            ))}
        </text>
    );
}

/** The x-axis title; its translation marks the genus as `<i>…</i>`, drawn as italic tspans. */
function AxisLabel({
    text,
    viewBox,
}: {
    text: string;
    viewBox?: { x: number; y: number; width: number; height: number };
}): ReactElement | null {
    if (!viewBox) return null;
    const parts = text.split(/<i>(.*?)<\/i>/);
    return (
        <text
            x={viewBox.x + viewBox.width / 2}
            y={viewBox.y + viewBox.height + 8}
            textAnchor="middle"
            dominantBaseline="hanging"
            fill="#595959"
            fontSize={12}
        >
            {parts.map((part, i) =>
                i % 2 === 1 ? (
                    <tspan key={i} fontStyle="italic">
                        {part}
                    </tspan>
                ) : (
                    part
                )
            )}
        </text>
    );
}

/**
 * Horizontal 100 % stacked bars, one per combination (Recharts, like every chart of the new
 * frontend). The legend is a list beside it (see TypingLegend), not a Recharts legend, so the
 * page and the PNG export lay it out themselves.
 */
export function TypingBarChart({
    axisTitle,
    legend,
    bars,
    label,
    segmentTitle,
    nLabel,
    width,
    compact = false,
}: TypingBarChartProps): ReactElement {
    const nameWidth = compact ? 1 : labelWidth(width);
    const textWidth = compact ? compactTextWidth(width) : nameWidth;
    const longest = Math.max(
        1,
        ...bars.map((b) => linesOf(textOf(b, nLabel), textWidth).length)
    );
    const rowHeight = compact
        ? compactRowHeight(longest)
        : Math.max(
              46,
              ...bars.map(
                  (b) =>
                      linesOf(textOf(b, nLabel), nameWidth).length * LINE + 16
              )
          );
    const data = bars.map((bar) => {
        const point: Record<string, string | number> = {
            key: bar.key,
            name: textOf(bar, nLabel),
        };
        legend.forEach((_, i) => {
            point[`s${i}`] = bar.shares[i];
            point[`c${i}`] = bar.counts[i];
        });
        return point;
    });
    return (
        <div
            role="img"
            aria-label={label}
            style={{ width: "100%", height: bars.length * rowHeight + 90 }}
        >
            <ResponsiveContainer width="100%" height="100%">
                <BarChart
                    layout="vertical"
                    data={data}
                    accessibilityLayer={false}
                    barCategoryGap={compact ? 0 : "22%"}
                    barSize={compact ? COMPACT_BAR : undefined}
                    margin={{ top: 6, right: 16, left: 4, bottom: 34 }}
                >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis
                        type="number"
                        domain={[0, 100]}
                        ticks={[0, 20, 40, 60, 80, 100]}
                        tick={{ fontSize: 12 }}
                        label={<AxisLabel text={axisTitle} />}
                    />
                    <YAxis
                        type="category"
                        dataKey="name"
                        width={nameWidth}
                        interval={0}
                        tickLine={!compact}
                        axisLine={!compact}
                        tick={
                            compact ? (
                                <AboveBarTick width={textWidth} />
                            ) : (
                                <NameTick width={nameWidth} />
                            )
                        }
                    />
                    <Tooltip
                        shared={false}
                        isAnimationActive={false}
                        content={({ active, payload }) => {
                            const hit = payload?.[0];
                            if (!active || !hit) return null;
                            const i = Number(String(hit.dataKey).slice(1));
                            const row = hit.payload as Record<
                                string,
                                number | string
                            >;
                            return (
                                <div
                                    style={{
                                        background: "#fff",
                                        border: "1px solid #ccc",
                                        borderRadius: 4,
                                        padding: 8,
                                        fontSize: 13,
                                        maxWidth: 320,
                                    }}
                                >
                                    <div>{String(row.name)}</div>
                                    <div style={{ color: legend[i]?.color }}>
                                        {segmentTitle(
                                            legend[i]?.name ?? "",
                                            Number(row[`c${i}`]),
                                            Number(row[`s${i}`])
                                        )}
                                    </div>
                                </div>
                            );
                        }}
                    />
                    {legend.map((entry, i) => (
                        <Bar
                            key={entry.name}
                            dataKey={`s${i}`}
                            stackId="subtypes"
                            fill={entry.color}
                            isAnimationActive={false}
                        />
                    ))}
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
}
