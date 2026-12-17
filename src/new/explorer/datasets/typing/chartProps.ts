import { ChartBar, TypingBarChartProps } from "./TypingBarChart";
import {
    countFor,
    labelOf,
    OTHER_SUBTYPES,
    shareOf,
    typingKind,
} from "./chartData";
import { subtypeName } from "./labels";
import { ChartModel } from "./models";
import { ITALIC_SUBTYPES, kindSlug, legendColors } from "./palette";

type Translate = (
    key: string,
    options?: Record<string, string | number>
) => string;

/** Everything TypingBarChart needs, from the chart model (the page and the PNG both use it). */
export function chartSvgProps(
    model: ChartModel,
    organismEn: string,
    t: Translate,
    numbers: Intl.NumberFormat
): Omit<TypingBarChartProps, "width"> {
    const kind = typingKind(organismEn);
    const name = subtypeName(t, kind);
    const colors = legendColors(model.legend, kind);
    const bars: ChartBar[] = model.drawn.map((group) => {
        const counts = model.legend.map((s) =>
            countFor(group, s, model.legend)
        );
        return {
            key: group.key,
            label: labelOf(group),
            n: group.n,
            counts,
            shares: counts.map((c) => shareOf(c, group)),
        };
    });
    return {
        axisTitle: t(`typing.axis.${kindSlug(kind)}`),
        legend: model.legend.map((subtype, i) => ({
            name: name(subtype),
            color: colors[i],
            italic:
                subtype !== OTHER_SUBTYPES && ITALIC_SUBTYPES.includes(kind),
        })),
        bars,
        label: t("typing.chartLabel", { year: model.year }),
        segmentTitle: (subtype, count, share) =>
            t("typing.segment", {
                name: subtype,
                count: numbers.format(count),
                share: numbers.format(Math.round(share * 10) / 10),
            }),
        nLabel: (n) =>
            t("typing.nLabel", { n: numbers.format(n) }).replace(
                / /g,
                "\u00a0"
            ),
    };
}
