import React, {
    KeyboardEvent,
    ReactElement,
    useCallback,
    useMemo,
    useState,
} from "react";
import {
    Box,
    Button,
    Checkbox,
    FormControl,
    FormControlLabel,
    FormGroup,
    FormLabel,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import {
    CartesianGrid,
    ComposedChart,
    ErrorBar,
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
import { PrevalenceRow } from "../rows";
import {
    buildSeries,
    chartData,
    chartSummary,
    listedSeries,
    MAX_PICKS,
    resolvePicks,
    Series,
    SERIES_COLORS,
    SERIES_DASHES,
    togglePick,
    yearsOf,
    yearTicks,
} from "./series";
import { YearValues } from "./YearValues";

type Notice = "" | "cap" | "last";

/** The Prevalence chart: one line per picked combination with its confidence interval. */
export function PrevalenceChartView({
    rows,
    state,
    update,
    organism,
    language,
}: ViewProps<PrevalenceRow>): ReactElement {
    const { t } = useT("new/Explorer");
    const { t: tHelp } = useT("new/Help");
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const [showAll, setShowAll] = useState(false);
    const [notice, setNotice] = useState<Notice>("");
    const [activeYear, setActiveYear] = useState<number | null>(null);

    const series = useMemo(() => buildSeries(rows), [rows]);
    const picks = useMemo(
        () => resolvePicks(state.combinations, series),
        [state.combinations, series]
    );
    const years = useMemo(() => yearsOf(picks), [picks]);
    const data = useMemo(() => chartData(picks), [picks]);
    const ticks = useMemo(
        () => yearTicks(years, phone ? 4 : 12),
        [years, phone]
    );
    const year =
        activeYear !== null && years.includes(activeYear) ? activeYear : null;
    const listed = listedSeries(series, picks, phone && !showAll);
    const hiddenCount = series.length - listed.length;

    const choose = useCallback(
        (target: Series): void => {
            const result = togglePick(picks, target);
            if (result.kind !== "changed") {
                setNotice(result.kind);
                return;
            }
            setNotice("");
            update((s) => ({
                ...s,
                combinations: result.picks.map((p) => p.combination),
            }));
        },
        [picks, update]
    );

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
        if (years.length === 0) return;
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

    const summary = chartSummary(organism.label, years, picks);
    const count = new Intl.NumberFormat(language);
    const hintId = "zn-chart-hint";

    return (
        <Box>
            <Box
                role="group"
                tabIndex={0}
                aria-label={t("prevalence.chart.label", summary)}
                aria-describedby={hintId}
                onKeyDown={onKeyDown}
                onFocus={() => {
                    if (year === null && years.length > 0)
                        setActiveYear(years[years.length - 1]);
                }}
                sx={{
                    width: "100%",
                    minWidth: 0,
                    height: { xs: 260, sm: 360 },
                    borderRadius: 1,
                    "&:focus-visible": {
                        outline: "3px solid",
                        outlineColor: "primary.main",
                        outlineOffset: 2,
                    },
                }}
            >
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
                            domain={[0, "auto"]}
                            width={phone ? 40 : 52}
                            tickFormatter={(v: number) => `${v} %`}
                            tick={{ fontSize: phone ? 11 : 13 }}
                        />
                        <Tooltip
                            isAnimationActive={false}
                            content={({ active, payload }) => {
                                const hovered = payload?.[0]?.payload?.year as
                                    | number
                                    | undefined;
                                if (!active || hovered === undefined)
                                    return null;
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
                                            picks={picks}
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
                        {picks.map((s, i) => (
                            <Line
                                key={s.key}
                                type="linear"
                                dataKey={`p${i}`}
                                stroke={SERIES_COLORS[i]}
                                strokeWidth={2}
                                strokeDasharray={SERIES_DASHES[i]}
                                dot={{ r: 3, fill: SERIES_COLORS[i] }}
                                activeDot={{ r: 5 }}
                                connectNulls
                                isAnimationActive={false}
                            >
                                <ErrorBar
                                    dataKey={`e${i}`}
                                    width={4}
                                    strokeWidth={1.25}
                                    stroke={SERIES_COLORS[i]}
                                />
                            </Line>
                        ))}
                    </ComposedChart>
                </ResponsiveContainer>
            </Box>

            <Box
                id={hintId}
                sx={{ mt: 1, fontSize: 13, color: "text.secondary" }}
            >
                {t("prevalence.chart.hint")}
            </Box>
            <Box
                role="status"
                aria-live="polite"
                aria-atomic="true"
                data-testid="chart-readout"
                sx={{ mt: 1, minHeight: 24, fontSize: 14 }}
            >
                {year !== null && (
                    <YearValues year={year} picks={picks} language={language} />
                )}
            </Box>

            <Box
                component="ul"
                aria-label={t("prevalence.chart.legend")}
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
                {picks.map((s, i) => (
                    <Box component="li" key={s.key}>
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
                        {s.label}
                    </Box>
                ))}
            </Box>

            <FormControl
                component="fieldset"
                variant="standard"
                sx={{ mt: 2.5, width: "100%" }}
            >
                <FormLabel component="legend" sx={{ fontWeight: 700 }}>
                    {t("prevalence.chart.pickTitle", {
                        count: picks.length,
                        max: MAX_PICKS,
                    })}
                </FormLabel>
                {/* A sibling of the legend, which must stay the fieldset's first child. */}
                <FilterInfo
                    subject="combinations"
                    name={tHelp("names.combinations")}
                    id="zn-chart-picks-info"
                >
                    <Box component="span" sx={{ fontSize: 14 }}>
                        {tHelp("names.combinationsHint")}
                    </Box>
                </FilterInfo>
                <Box
                    role="status"
                    sx={{ minHeight: 22, color: "error.main", fontSize: 14 }}
                >
                    {notice &&
                        t(`prevalence.chart.notice.${notice}`, {
                            max: MAX_PICKS,
                        })}
                </Box>
                <FormGroup
                    sx={{
                        flexWrap: "nowrap",
                        maxHeight: phone ? undefined : 320,
                        overflowY: phone ? undefined : "auto",
                    }}
                >
                    {listed.map((s) => {
                        const index = picks.indexOf(s);
                        return (
                            <FormControlLabel
                                key={s.key}
                                sx={{ alignItems: "flex-start", mr: 0 }}
                                control={
                                    <Checkbox
                                        checked={index !== -1}
                                        onChange={() => choose(s)}
                                    />
                                }
                                label={
                                    <Box component="span" sx={{ pt: 1 }}>
                                        {index !== -1 && (
                                            <Box
                                                component="span"
                                                aria-hidden="true"
                                                sx={{
                                                    display: "inline-block",
                                                    width: 10,
                                                    height: 10,
                                                    mr: 0.75,
                                                    borderRadius: "50%",
                                                    bgcolor:
                                                        SERIES_COLORS[index],
                                                }}
                                            />
                                        )}
                                        {s.label}
                                        <Box
                                            component="span"
                                            sx={{ color: "text.secondary" }}
                                        >
                                            {" "}
                                            (
                                            {t("prevalence.chart.samplesIn", {
                                                n: count.format(s.totalSamples),
                                            })}
                                            )
                                        </Box>
                                    </Box>
                                }
                            />
                        );
                    })}
                </FormGroup>
            </FormControl>
            {phone && (showAll || hiddenCount > 0) && (
                <Button
                    variant="outlined"
                    size="small"
                    sx={{ mt: 1 }}
                    onClick={() => setShowAll((v) => !v)}
                >
                    {showAll
                        ? t("prevalence.chart.showFewer")
                        : t("prevalence.chart.showAll", { n: series.length })}
                </Button>
            )}
        </Box>
    );
}
