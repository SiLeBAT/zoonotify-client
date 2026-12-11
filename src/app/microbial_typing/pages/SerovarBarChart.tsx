import React from "react";
import { useTranslation } from "react-i18next";
import {
    Bar,
    BarChart,
    CartesianGrid,
    DefaultTooltipContent,
    Legend,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { OTHER_SEROVARS, type SerovarChart as Chart } from "./serovarChart";

/**
 * CARTOColors "Prism" (#1953), replacing ColorBrewer "Spectral" whose light
 * yellow was hard to see on screen: one colour per serovar in rank order, and
 * the palette's neutral grey for other serovars. The first colour is Prism's
 * lighter purple, not its dark one, which was hard to tell from the dark blue
 * next to it.
 */
const SEROVAR_COLORS = [
    "#994E95",
    "#1D6996",
    "#38A6A5",
    "#0F8554",
    "#73AF48",
    "#EDAD08",
    "#E17C05",
    "#CC503E",
    "#94346E",
    "#6F4070",
];
const OTHER_COLOR = "#666666";

/**
 * Organisms with their own palette: the ten ranked subgroups' colours, then
 * the colour of the rest. STEC uses "miller_stone" from the R Graph Gallery
 * palette finder, as the ticket lists it (#1996).
 */
const PALETTES: Record<string, { ranked: string[]; other: string }> = {
    STEC: {
        ranked: [
            "#4F6980",
            "#849DB1",
            "#A2CEAA",
            "#638B66",
            "#BFBB60",
            "#F47942",
            "#FBB04E",
            "#B66353",
            "#D7CE9F",
            "#B9AA97",
        ],
        other: "#7E756D",
    },
};

/**
 * Subgroups that keep one colour whatever their rank, per organism, all from
 * Prism: the Campylobacter species as in the BfR report's figure (#1954), and
 * the Listeria serogroups (#1955) and MRSA clonal groups (#1956) in the hues
 * nearest the report's, and the Enterococcus species as in the report (#1957).
 */
const FIXED_COLORS: Record<string, Record<string, string>> = {
    "Enterococcus spp.": {
        "Enterococcus faecalis": "#1D6996",
        "Enterococcus faecium": "#EDAD08",
    },
    MRSA: {
        "CC398 t011": "#38A6A5",
        "CC398 t034": "#1D6996",
        "other CC398": "#994E95",
        "andere CC398": "#994E95",
        "non CC398": "#CC503E",
    },
    "Campylobacter spp.": {
        "C. coli": "#CC503E",
        "C. jejuni": "#1D6996",
        "C. lari": "#EDAD08",
    },
    "Listeria monocytogenes": {
        IIa: "#EDAD08",
        IIb: "#E17C05",
        IIc: "#73AF48",
        IVa: "#38A6A5",
        IVb: "#1D6996",
    },
};

/**
 * Each series' fill, in legend order: a fixed colour where the organism has
 * one, otherwise the next colour of its palette (Prism unless it has its own)
 * that no fixed subgroup holds.
 */
function seriesColors(serovars: string[], organism: string): string[] {
    const fixed = FIXED_COLORS[organism] ?? {};
    const palette = PALETTES[organism] ?? {
        ranked: SEROVAR_COLORS,
        other: OTHER_COLOR,
    };
    const reserved = new Set(Object.values(fixed));
    const free = palette.ranked.filter((color) => !reserved.has(color));
    let next = 0;
    return serovars.map((serovar) => {
        if (serovar === OTHER_SEROVARS) return palette.other;
        return fixed[serovar] ?? free[next++];
    });
}

/** The x-axis title per organism (#1954), keyed by the organism's id. */
const AXIS_TITLES: Record<string, string> = {
    "Salmonella spp.": "SerovarShareAxis",
    "Campylobacter spp.": "CampylobacterShareAxis",
    "Listeria monocytogenes": "ListeriaShareAxis",
    MRSA: "MrsaShareAxis",
    STEC: "StecShareAxis",
    "Enterococcus spp.": "EnterococcusShareAxis",
};

/** The lumped subgroups' legend name per organism, where not serovars. */
const OTHER_NAMES: Record<string, string> = {
    STEC: "OtherSerotypes",
};

/**
 * Organisms whose subgroups are species, set in italics in the legend
 * (#1954, #1957); Salmonella serovars stay roman.
 */
const ITALIC_SUBGROUPS = ["Campylobacter spp.", "Enterococcus spp."];

const BAR_HEIGHT = 44;

/** Space between the bars and the legend, in px (#1951). */
const LEGEND_GAP = 24;

/** Recharts reads a dataKey as a path, so a serovar's "." would break it. */
function segmentKey(index: number): string {
    return `s${index}`;
}

/**
 * The x-axis title. Its translation marks the genus as `<i>…</i>`, which a
 * plain Recharts label would print literally, so draw the italics as tspans.
 */
function AxisLabel({
    text,
    viewBox,
}: {
    text: string;
    /** Set by Recharts: the axis's box. */
    viewBox?: { x: number; y: number; width: number; height: number };
}): JSX.Element | null {
    if (!viewBox) return null;
    // split on <i>…</i>: odd-indexed parts are the italic ones
    const parts = text.split(/<i>(.*?)<\/i>/);
    return (
        <text
            x={viewBox.x + viewBox.width / 2}
            y={viewBox.y + viewBox.height + 10}
            textAnchor="middle"
            dominantBaseline="hanging"
            fill="#666"
        >
            {parts.map((part, index) =>
                index % 2 === 1 ? (
                    <tspan key={index} fontStyle="italic">
                        {part}
                    </tspan>
                ) : (
                    part
                )
            )}
        </text>
    );
}

export function SerovarBarChart({
    chart,
    organism,
}: {
    chart: Chart;
    /** The typing organism's id, e.g. "Campylobacter spp.". */
    organism: string;
}): JSX.Element {
    const { t } = useTranslation(["MicrobialTyping"]);

    const colors = seriesColors(chart.serovars, organism);
    const otherName = t(OTHER_NAMES[organism] ?? "OtherSerovars");
    const legendName = (name: string): React.ReactNode =>
        ITALIC_SUBGROUPS.includes(organism) && name !== otherName ? (
            <span style={{ fontStyle: "italic" }}>{name}</span>
        ) : (
            name
        );
    const data = chart.bars.map((bar) => {
        const point: Record<string, string | number> = {
            label: `${bar.sampleOrigin}, ${bar.matrix}, ${bar.samplingStage}, N = ${bar.n}`,
        };
        chart.serovars.forEach((serovar, index) => {
            point[segmentKey(index)] = bar.shares[serovar] ?? 0;
        });
        return point;
    });

    return (
        <ResponsiveContainer
            width="100%"
            height={chart.bars.length * BAR_HEIGHT + 160}
        >
            <BarChart
                layout="vertical"
                data={data}
                barCategoryGap="25%"
                margin={{ top: 10, right: 30, left: 20, bottom: 30 }}
            >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis
                    type="number"
                    domain={[0, 100]}
                    ticks={[0, 20, 40, 60, 80, 100]}
                    label={
                        <AxisLabel
                            text={t(
                                AXIS_TITLES[organism] ?? "SerovarShareAxis"
                            )}
                        />
                    }
                />
                <YAxis
                    dataKey="label"
                    type="category"
                    width={380}
                    tick={{ fontSize: 13 }}
                />
                {/* Only the hovered segment, not the whole bar (#1997).
                    Recharts gives such a tooltip no label, so head it with
                    the hovered bar's combination. */}
                <Tooltip
                    shared={false}
                    formatter={(value: number) => `${value.toFixed(1)} %`}
                    content={(props) => (
                        <DefaultTooltipContent
                            {...props}
                            label={props.payload?.[0]?.payload?.label}
                        />
                    )}
                />
                <Legend
                    layout="vertical"
                    verticalAlign="middle"
                    align="right"
                    // Recharts measures the legend with its padding and
                    // narrows the plot to fit, so this is the gap to the bars.
                    wrapperStyle={{ paddingLeft: LEGEND_GAP }}
                    formatter={legendName}
                />
                {chart.serovars.map((serovar, index) => {
                    const other = serovar === OTHER_SEROVARS;
                    return (
                        <Bar
                            key={serovar}
                            dataKey={segmentKey(index)}
                            name={other ? otherName : serovar}
                            stackId="serovars"
                            fill={colors[index]}
                            isAnimationActive={false}
                        />
                    );
                })}
            </BarChart>
        </ResponsiveContainer>
    );
}
