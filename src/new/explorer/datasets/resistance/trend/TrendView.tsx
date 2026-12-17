import React, {
    KeyboardEvent,
    ReactElement,
    memo,
    startTransition,
    useEffect,
    useCallback,
    useDeferredValue,
    useMemo,
    useRef,
    useState,
} from "react";
import {
    Box,
    Checkbox,
    FormControl,
    FormControlLabel,
    FormGroup,
    FormLabel,
    TextField,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import {
    CartesianGrid,
    ComposedChart,
    Customized,
    Line,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { useT } from "../../../../i18n/useT";
import { FilterInfo } from "../../../help/FilterInfo";
import { ViewProps } from "../../../model";
import {
    SERIES_COLORS,
    SERIES_DASHES,
    yearTicks,
} from "../../prevalence/chart/series";
import { ResistanceRow } from "../rows";
import {
    buildCombinations,
    chartData,
    hasSpecies,
    MAX_HIGHLIGHTS,
    resolveCombination,
    resolveHighlights,
    SubstanceTrend,
    toggleHighlight,
    trendsOf,
    yearsOf,
} from "./series";

/** Lines of substances that are not highlighted. */
export const GREY = "#8C959D";

/** How long after the last pick the URL is written. */
const URL_WRITE_DELAY_MS = 300;

type Notice = "" | "cap" | "last";

/** The numbers of one year for every highlighted substance: tooltip and keyboard read-out. */
function YearValues({
    year,
    trends,
    highlighted,
    language,
}: {
    year: number;
    trends: SubstanceTrend[];
    highlighted: string[];
    language: string;
}): ReactElement {
    const { t } = useT("new/Explorer");
    const fmt = new Intl.NumberFormat(language, { maximumFractionDigits: 2 });
    const count = new Intl.NumberFormat(language, { maximumFractionDigits: 0 });
    const or = (v: number | null, f: Intl.NumberFormat): string =>
        v === null ? "–" : f.format(v);
    return (
        <Box component="div">
            <Box component="p" sx={{ m: 0, fontWeight: 700 }}>
                {year}
            </Box>
            <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
                {highlighted.map((code, i) => {
                    const p = trends
                        .find((x) => x.code === code)
                        ?.points.find((q) => q.year === year);
                    return (
                        <Box component="li" key={code} sx={{ mt: 0.5 }}>
                            <Box
                                component="span"
                                aria-hidden="true"
                                sx={{
                                    display: "inline-block",
                                    width: 10,
                                    height: 10,
                                    mr: 0.75,
                                    borderRadius: "50%",
                                    bgcolor: SERIES_COLORS[i],
                                }}
                            />
                            <strong>{code}</strong>
                            {": "}
                            {p
                                ? t("resistanceTrend.values", {
                                      rate: fmt.format(p.rate),
                                      ciMin: or(p.ciMin, fmt),
                                      ciMax: or(p.ciMax, fmt),
                                      tested: or(p.tested, count),
                                      resistant: or(p.resistant, count),
                                  })
                                : t("resistanceTrend.noValue")}
                        </Box>
                    );
                })}
            </Box>
        </Box>
    );
}

interface PlotProps {
    data: Record<string, number>[];
    trends: SubstanceTrend[];
    highlighted: string[];
    years: number[];
    ticks: number[];
    year: number | null;
    phone: boolean;
    language: string;
}

interface Scale {
    (v: number): number;
}
interface ChartAxes {
    xAxisMap?: Record<string, { scale: Scale }>;
    yAxisMap?: Record<string, { scale: Scale }>;
}

/** The lines of substances that are not highlighted, drawn as one group of grey paths. */
function GreyLines({
    greyTrends,
    xAxisMap,
    yAxisMap,
}: ChartAxes & { greyTrends: SubstanceTrend[] }): ReactElement | null {
    const x = xAxisMap && Object.values(xAxisMap)[0]?.scale;
    const y = yAxisMap && Object.values(yAxisMap)[0]?.scale;
    if (!x || !y) return null;
    return (
        <g data-testid="grey-lines" fill="none" stroke={GREY} strokeWidth={1}>
            {greyTrends.map((trend) => (
                <path
                    key={trend.code}
                    d={trend.points
                        .map((p) => `${x(p.year)},${y(p.rate)}`)
                        .join("L")
                        .replace(/^/, "M")}
                />
            ))}
        </g>
    );
}

/** The recharts drawing; memoised so it only redraws when its own inputs change. */
const TrendPlot = memo(function TrendPlot({
    data,
    trends,
    highlighted,
    years,
    ticks,
    year,
    phone,
    language,
}: PlotProps): ReactElement {
    const { t } = useT("new/Explorer");
    const lineOf = (trend: SubstanceTrend, index: number): ReactElement => {
        const i = highlighted.indexOf(trend.code);
        return (
            <Line
                key={trend.code}
                type="linear"
                dataKey={`s${index}`}
                stroke={i === -1 ? GREY : SERIES_COLORS[i]}
                strokeWidth={i === -1 ? 1 : 2.5}
                strokeDasharray={i === -1 ? undefined : SERIES_DASHES[i]}
                dot={i === -1 ? false : { r: 3, fill: SERIES_COLORS[i] }}
                activeDot={i === -1 ? false : { r: 5 }}
                connectNulls
                isAnimationActive={false}
            />
        );
    };
    return (
        <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
                data={data}
                accessibilityLayer={false}
                margin={{
                    top: 8,
                    right: phone ? 12 : 24,
                    bottom: 4,
                    left: 0,
                }}
            >
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                    dataKey="year"
                    type="number"
                    domain={[years[0], years[years.length - 1]]}
                    ticks={ticks}
                    allowDecimals={false}
                    tick={{ fontSize: phone ? 11 : 13 }}
                />
                <YAxis
                    domain={[0, 100]}
                    width={phone ? 52 : 64}
                    tickFormatter={(v: number) => `${v}`}
                    tick={{ fontSize: phone ? 11 : 13 }}
                    label={{
                        value: t("resistanceTrend.yAxis"),
                        angle: -90,
                        position: "insideLeft",
                        style: {
                            textAnchor: "middle",
                            fontSize: phone ? 11 : 13,
                        },
                    }}
                />
                <Tooltip
                    isAnimationActive={false}
                    content={({ active, payload }) => {
                        const hovered = payload?.[0]?.payload?.year as
                            | number
                            | undefined;
                        if (!active || hovered === undefined) return null;
                        return (
                            <Box
                                sx={{
                                    bgcolor: "background.paper",
                                    border: "1px solid",
                                    borderColor: "divider",
                                    borderRadius: 1,
                                    p: 1,
                                    fontSize: 13,
                                    maxWidth: 320,
                                }}
                            >
                                <YearValues
                                    year={hovered}
                                    trends={trends}
                                    highlighted={highlighted}
                                    language={language}
                                />
                            </Box>
                        );
                    }}
                />
                {year !== null && (
                    <ReferenceLine
                        x={year}
                        stroke="#566676"
                        strokeDasharray="2 2"
                    />
                )}
                {/* Grey lines are plain paths below the highlighted ones: far cheaper to redraw than a recharts Line each. */}
                <Customized
                    component={
                        <GreyLines
                            greyTrends={trends.filter(
                                (trend) => !highlighted.includes(trend.code)
                            )}
                        />
                    }
                />
                {trends.map((trend, index) =>
                    highlighted.includes(trend.code)
                        ? lineOf(trend, index)
                        : null
                )}
            </ComposedChart>
        </ResponsiveContainer>
    );
});

/** `rows` itself while its content is unchanged, so memos keyed on it keep their result. */
function useStableRows(rows: ResistanceRow[]): ResistanceRow[] {
    const previous = useRef(rows);
    const same =
        previous.current.length === rows.length &&
        previous.current.every((row, i) => row === rows[i]);
    if (!same) previous.current = rows;
    return previous.current;
}

/** One checkbox of the substance list; memoised so a pick only redraws the rows that changed. */
const PickRow = memo(function PickRow({
    code,
    color,
    onToggle,
}: {
    code: string;
    color: string | null;
    onToggle: (code: string) => void;
}): ReactElement {
    return (
        <FormControlLabel
            sx={{ mr: 0 }}
            control={
                <Checkbox
                    checked={color !== null}
                    onChange={() => onToggle(code)}
                />
            }
            label={
                <Box component="span">
                    {color !== null && (
                        <Box
                            component="span"
                            aria-hidden="true"
                            sx={{
                                display: "inline-block",
                                width: 10,
                                height: 10,
                                mr: 0.75,
                                borderRadius: "50%",
                                bgcolor: color,
                            }}
                        />
                    )}
                    {code}
                </Box>
            }
        />
    );
});

/** The Resistance Trend: one line per substance for one combination, a few highlighted. */
export function ResistanceTrendView({
    rows: shellRows,
    state,
    update,
    organism,
    language,
}: ViewProps<ResistanceRow>): ReactElement {
    const { t } = useT("new/Explorer");
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const [notice, setNotice] = useState<Notice>("");
    const [activeYear, setActiveYear] = useState<number | null>(null);

    // The shell hands over a new array on every URL change (a substance pick included); the
    // lines only depend on its content.
    const rows = useStableRows(shellRows);
    const withSpecies = useMemo(() => hasSpecies(rows), [rows]);
    const combinations = useMemo(
        () => buildCombinations(rows, withSpecies),
        [rows, withSpecies]
    );
    const current = resolveCombination(state.combinations, combinations);
    const trends = useMemo(
        () => (current ? trendsOf(rows, current.key, withSpecies) : []),
        [rows, current, withSpecies]
    );
    // A pick shows at once; the URL (and the shell's filters and counts) follow in a transition.
    const [optimistic, setOptimistic] = useState<string[] | null>(null);
    const writeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const fromUrl = useMemo(
        () => resolveHighlights(state.substances, trends),
        [state.substances, trends]
    );
    // The pick stays shown until the URL has caught up with it (writes can land out of order).
    useEffect(() => {
        if (
            optimistic &&
            optimistic.length === fromUrl.length &&
            optimistic.every((code, i) => code === fromUrl[i])
        )
            setOptimistic(null);
    }, [optimistic, fromUrl]);
    const highlighted = optimistic ?? fromUrl;
    // The lines redraw after the checkboxes and the legend have: the pick feels instant and the
    // heavy chart update never blocks the rail (decision 159).
    const plotted = useDeferredValue(highlighted);
    const years = useMemo(() => yearsOf(trends), [trends]);
    const data = useMemo(() => chartData(trends), [trends]);
    const ticks = useMemo(
        () => yearTicks(years, phone ? 4 : 12),
        [years, phone]
    );
    const year =
        activeYear !== null && years.includes(activeYear) ? activeYear : null;

    // Read through a ref so `choose` (and with it every PickRow) keeps its identity.
    useEffect(
        () => () => {
            if (writeTimer.current) clearTimeout(writeTimer.current);
        },
        []
    );
    const latest = useRef(highlighted);
    latest.current = highlighted;
    const choose = useCallback(
        (code: string): void => {
            const result = toggleHighlight(latest.current, code);
            if (result.kind !== "changed") {
                setNotice(result.kind);
                return;
            }
            setNotice("");
            setOptimistic(result.picks);
            // One URL write after a burst of picks: the shell's filters and counts are the
            // expensive part and must not hold up the next pick.
            if (writeTimer.current) clearTimeout(writeTimer.current);
            writeTimer.current = setTimeout(() => {
                writeTimer.current = null;
                startTransition(() =>
                    update((s) => ({ ...s, substances: result.picks }))
                );
            }, URL_WRITE_DELAY_MS);
        },
        [update]
    );

    if (!current || trends.length === 0)
        return (
            <Box role="status" sx={{ p: 2 }}>
                {t("resistanceTrend.noData")}
            </Box>
        );

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
        const at = year === null ? years.length - 1 : years.indexOf(year);
        let next = at;
        if (event.key === "ArrowLeft") next = Math.max(0, at - 1);
        else if (event.key === "ArrowRight")
            next = Math.min(years.length - 1, at + 1);
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = years.length - 1;
        else return;
        event.preventDefault();
        setActiveYear(years[next]);
    };

    const count = new Intl.NumberFormat(language);
    const hintId = "zn-trend-hint";
    const colorOf = (code: string): string | null => {
        const i = highlighted.indexOf(code);
        return i === -1 ? null : SERIES_COLORS[i];
    };
    const greyCount = trends.length - plotted.length;
    return (
        <Box>
            <TextField
                select
                size="small"
                label={t("resistanceTrend.combination")}
                value={current.key}
                onChange={(e) => {
                    const next = combinations.find(
                        (c) => c.key === e.target.value
                    );
                    if (next)
                        update((s) => ({
                            ...s,
                            combinations: [next.combination],
                        }));
                }}
                SelectProps={{ native: true }}
                InputLabelProps={{ shrink: true }}
                sx={{ mb: 2, width: "100%", maxWidth: 640 }}
            >
                {combinations.map((c) => (
                    <option key={c.key} value={c.key} disabled={!c.enabled}>
                        {t(
                            c.enabled
                                ? "resistanceTrend.combinationOption"
                                : "resistanceTrend.combinationDisabled",
                            { label: c.label, n: count.format(c.n) }
                        )}
                    </option>
                ))}
            </TextField>

            <Box
                role="group"
                tabIndex={0}
                aria-label={t("resistanceTrend.label", {
                    organism: organism.label,
                    from: years[0],
                    to: years[years.length - 1],
                    names: plotted.join(", "),
                })}
                aria-describedby={hintId}
                onKeyDown={onKeyDown}
                onFocus={() => {
                    if (year === null && years.length > 0)
                        setActiveYear(years[years.length - 1]);
                }}
                sx={{
                    width: "100%",
                    minWidth: 0,
                    height: { xs: 280, sm: 380 },
                    borderRadius: 1,
                    "&:focus-visible": {
                        outline: "3px solid",
                        outlineColor: "primary.main",
                        outlineOffset: 2,
                    },
                }}
            >
                <TrendPlot
                    data={data}
                    trends={trends}
                    highlighted={plotted}
                    years={years}
                    ticks={ticks}
                    year={year}
                    phone={phone}
                    language={language}
                />
            </Box>

            <Box
                id={hintId}
                sx={{ mt: 1, fontSize: 13, color: "text.secondary" }}
            >
                {t("resistanceTrend.hint")}
            </Box>
            <Box
                role="status"
                aria-live="polite"
                aria-atomic="true"
                data-testid="chart-readout"
                sx={{ mt: 1, minHeight: 24, fontSize: 14 }}
            >
                {year !== null && (
                    <YearValues
                        year={year}
                        trends={trends}
                        highlighted={plotted}
                        language={language}
                    />
                )}
            </Box>

            <Box
                component="ul"
                aria-label={t("resistanceTrend.legend")}
                sx={{
                    listStyle: "none",
                    m: 0,
                    mt: 1.5,
                    p: 0,
                    display: "flex",
                    flexDirection: "column",
                    gap: 0.5,
                    fontSize: 14,
                }}
            >
                {plotted.map((code, i) => (
                    <Box component="li" key={code}>
                        <Box
                            component="svg"
                            aria-hidden="true"
                            width="28"
                            height="10"
                            sx={{ mr: 1, verticalAlign: "middle" }}
                        >
                            <line
                                x1="0"
                                y1="5"
                                x2="28"
                                y2="5"
                                stroke={SERIES_COLORS[i]}
                                strokeWidth="3"
                                strokeDasharray={SERIES_DASHES[i]}
                            />
                        </Box>
                        {code}
                    </Box>
                ))}
                {greyCount > 0 && (
                    <Box component="li">
                        <Box
                            component="svg"
                            aria-hidden="true"
                            width="28"
                            height="10"
                            sx={{ mr: 1, verticalAlign: "middle" }}
                        >
                            <line
                                x1="0"
                                y1="5"
                                x2="28"
                                y2="5"
                                stroke={GREY}
                                strokeWidth="1.5"
                            />
                        </Box>
                        {t("resistanceTrend.others", { n: greyCount })}
                    </Box>
                )}
            </Box>

            <FormControl
                component="fieldset"
                variant="standard"
                sx={{ mt: 2.5, width: "100%" }}
            >
                <FormLabel component="legend" sx={{ fontWeight: 700 }}>
                    {t("resistanceTrend.pickTitle", {
                        count: highlighted.length,
                        max: MAX_HIGHLIGHTS,
                    })}
                </FormLabel>
                {/* A sibling of the legend, which must stay the fieldset's first child. */}
                <FilterInfo
                    subject="substance"
                    name={t("resistanceTrend.pickInfo")}
                    id="zn-trend-picks-info"
                >
                    <Box component="span" sx={{ fontSize: 14 }}>
                        {t("resistanceTrend.pickInfoHint")}
                    </Box>
                </FilterInfo>
                <Box
                    role="status"
                    sx={{ minHeight: 22, color: "error.main", fontSize: 14 }}
                >
                    {notice &&
                        t(`resistanceTrend.notice.${notice}`, {
                            max: MAX_HIGHLIGHTS,
                        })}
                </Box>
                <FormGroup
                    sx={{
                        flexWrap: "nowrap",
                        maxHeight: phone ? 360 : 320,
                        overflowY: "auto",
                    }}
                >
                    {trends.map((trend) => (
                        <PickRow
                            key={trend.code}
                            code={trend.code}
                            color={colorOf(trend.code)}
                            onToggle={choose}
                        />
                    ))}
                </FormGroup>
            </FormControl>
        </Box>
    );
}
