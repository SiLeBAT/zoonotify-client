import React, {
    ReactElement,
    useCallback,
    useEffect,
    useMemo,
    useRef,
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
    TextField,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import {
    Bar as BarSeries,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { useT } from "../../../../i18n/useT";
import { ErrorPane, LoadingPane } from "../../../components/states";
import { FilterInfo } from "../../../help/FilterInfo";
import { listedPicks, touchedRows } from "../../../pickCap";
import { Slice, ViewProps } from "../../../model";
import { ResistanceRow } from "../rows";
import { Bar, GROUP_COLORS, viewOf, withDrawn } from "./bars";
import { loadMultiSlice, peekMultiSlice } from "./loader";
import { MultiRow } from "./rows";

type Result =
    | { status: "loading"; key: string }
    | { status: "error"; key: string }
    | { status: "ready"; key: string; slice: Slice<MultiRow> };

/** The organism's multi-resistance rows: cached ones at once, else loaded when the view opens. */
function useMultiSlice(
    organism: ViewProps["organism"],
    language: ViewProps["language"]
): { result: Result; retry: () => void } {
    const key = `${organism.documentId}|${language}`;
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState<Result>(() => {
        const hit = peekMultiSlice(organism, language);
        return hit
            ? { status: "ready", key, slice: hit }
            : { status: "loading", key };
    });
    useEffect(() => {
        let live = true;
        const hit = peekMultiSlice(organism, language);
        if (hit) {
            setResult({ status: "ready", key, slice: hit });
            return undefined;
        }
        setResult({ status: "loading", key });
        loadMultiSlice(organism, language)
            .then((slice) => live && setResult({ status: "ready", key, slice }))
            .catch(() => live && setResult({ status: "error", key }));
        return () => {
            live = false;
        };
        // `organism` is identified by its documentId.
    }, [key, attempt]);
    return {
        result: result.key === key ? result : { status: "loading", key },
        retry: () => setAttempt((n) => n + 1),
    };
}

/** A name broken into lines of at most `max` characters (words are not split). */
export function wrapLabel(text: string, max: number, lines = 3): string[] {
    const out: string[] = [];
    let line = "";
    for (const word of text.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (line && next.length > max) {
            out.push(line);
            line = word;
        } else line = next;
    }
    if (line) out.push(line);
    if (out.length > lines) {
        const kept = out.slice(0, lines);
        kept[lines - 1] = `${kept[lines - 1]} …`;
        return kept;
    }
    return out;
}

interface TickProps {
    x?: number;
    y?: number;
    payload?: { value: string };
}

const BAND = { wide: 54, narrow: 70 };
const LABEL_WIDTH = 250;

/** The multi-resistance view: a 100 % stacked bar per combination for one year. */
export function MultiResistanceView({
    organism,
    language,
    state,
    update,
}: ViewProps<ResistanceRow>): ReactElement {
    const { t } = useT("new/Explorer");
    const { t: tHelp } = useT("new/Help");
    const theme = useTheme();
    const narrow = useMediaQuery(theme.breakpoints.down("md"));
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const [showAllPicks, setShowAllPicks] = useState(false);
    const [showTable, setShowTable] = useState(false);
    const tableRegion = useRef<HTMLDivElement>(null);
    // As in the current frontend, opening the table moves keyboard focus into it.
    useEffect(() => {
        if (showTable) tableRegion.current?.focus();
    }, [showTable]);
    const { result, retry } = useMultiSlice(organism, language);
    const slice = result.status === "ready" ? result.slice : null;

    const view = useMemo(
        () => (slice ? viewOf(slice.rows, state) : null),
        [slice, state]
    );
    const numbers = useMemo(
        () =>
            new Intl.NumberFormat(language, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
            }),
        [language]
    );

    const choose = useCallback(
        (bar: Bar, on: boolean): void => {
            if (!view) return;
            const drawn = on
                ? view.bars.bars.filter(
                      (b) => b === bar || view.drawn.includes(b)
                  )
                : view.drawn.filter((b) => b !== bar);
            update((s) => withDrawn(s, view.bars.bars, drawn));
        },
        [view, update]
    );

    if (result.status === "error") return <ErrorPane onRetry={retry} />;
    if (!slice || !view) return <LoadingPane />;
    if (slice.rows.length === 0)
        return <Box role="status">{t("multi.none")}</Box>;
    if (view.year === undefined)
        return <Box role="status">{t("multi.noneFiltered")}</Box>;

    const { year, scheme, drawn } = view;
    const { bars, belowMinimum } = view.bars;
    const groupName = (code: number): string => t(`multi.groups.${code}`);
    const band = narrow ? BAND.narrow : BAND.wide;
    const byKey = new Map(bars.map((b) => [b.key, b]));
    const data = drawn.map((bar) => {
        const row: Record<string, string | number> = { key: bar.key };
        for (const g of bar.groups) row[`g${g.code}`] = g.count;
        return row;
    });
    const labelOf = (bar: Bar): string => `${bar.name} (N = ${bar.n})`;
    const listed = listedPicks(
        bars,
        touchedRows(bars, drawn),
        phone && !showAllPicks
    );

    const Tick = ({ x = 0, y = 0, payload }: TickProps): ReactElement => {
        const bar = payload ? byKey.get(payload.value) : undefined;
        const lines = bar
            ? wrapLabel(labelOf(bar), narrow ? 60 : 36, narrow ? 2 : 3)
            : [];
        // Wide: right-aligned, centred on the bar. Narrow: above the bar, left-aligned.
        const first = narrow
            ? y - band / 2 + 12
            : y - ((lines.length - 1) * 14) / 2;
        return (
            <text
                x={narrow ? 2 : x - 8}
                textAnchor={narrow ? "start" : "end"}
                fontSize={12}
                fill="#10202e"
            >
                {lines.map((line, i) => (
                    <tspan key={line} x={narrow ? 2 : x - 8} y={first + i * 14}>
                        {line}
                    </tspan>
                ))}
            </text>
        );
    };

    const columnHeads = (
        <>
            <th scope="col">{t("multi.columns.combination")}</th>
            <th scope="col" className="num">
                {t("multi.columns.tested")}
            </th>
            {scheme.map((code) => (
                <th key={code} scope="col" className="num">
                    {groupName(code)} (%)
                </th>
            ))}
        </>
    );

    return (
        <Box>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, mb: 2 }}>
                <TextField
                    select
                    size="small"
                    label={t("multi.year")}
                    value={year}
                    onChange={(e) =>
                        update((s) => ({ ...s, year: Number(e.target.value) }))
                    }
                    SelectProps={{ native: true }}
                    InputLabelProps={{ shrink: true }}
                    sx={{ minWidth: 140 }}
                >
                    {view.years.map((y) => (
                        <option key={y} value={y}>
                            {y}
                        </option>
                    ))}
                </TextField>
            </Box>

            {drawn.length === 0 ? (
                <Box role="status" sx={{ py: 2 }}>
                    {bars.length === 0
                        ? t("multi.noneYear", { year })
                        : t("multi.noneDrawn")}
                </Box>
            ) : (
                <Box
                    role="group"
                    aria-label={t("multi.chartLabel", {
                        organism: organism.label,
                        year,
                        count: drawn.length,
                    })}
                    sx={{ width: "100%", minWidth: 0 }}
                >
                    <ResponsiveContainer
                        width="100%"
                        height={drawn.length * band + 64}
                    >
                        <BarChart
                            layout="vertical"
                            data={data}
                            stackOffset="expand"
                            barCategoryGap={narrow ? "45%" : "25%"}
                            accessibilityLayer={false}
                            margin={{
                                top: 4,
                                right: 16,
                                bottom: 24,
                                left: 0,
                            }}
                        >
                            <CartesianGrid
                                strokeDasharray="3 3"
                                horizontal={false}
                            />
                            <XAxis
                                type="number"
                                domain={[0, 1]}
                                tickFormatter={(v: number) =>
                                    `${Math.round(v * 100)} %`
                                }
                                tick={{ fontSize: 12 }}
                                label={{
                                    value: t("multi.axis"),
                                    position: "bottom",
                                    offset: 4,
                                    fontSize: 12,
                                }}
                            />
                            <YAxis
                                dataKey="key"
                                type="category"
                                width={narrow ? 1 : LABEL_WIDTH}
                                tick={<Tick />}
                                tickLine={false}
                                axisLine={!narrow}
                                interval={0}
                            />
                            <Tooltip
                                isAnimationActive={false}
                                content={({ active, payload }) => {
                                    const bar = byKey.get(
                                        payload?.[0]?.payload?.key
                                    );
                                    if (!active || !bar) return null;
                                    return (
                                        <Box
                                            sx={{
                                                bgcolor: "background.paper",
                                                border: "1px solid",
                                                borderColor: "divider",
                                                borderRadius: 1,
                                                p: 1,
                                                fontSize: 13,
                                                maxWidth: 340,
                                            }}
                                        >
                                            <Box sx={{ fontWeight: 700 }}>
                                                {labelOf(bar)}
                                            </Box>
                                            {bar.groups.map((g) => (
                                                <Box key={g.code}>
                                                    <Swatch code={g.code} />
                                                    {groupName(g.code)}:{" "}
                                                    {t("multi.tooltip", {
                                                        isolates: g.count,
                                                        n: bar.n,
                                                        percent: numbers.format(
                                                            g.share * 100
                                                        ),
                                                    })}
                                                </Box>
                                            ))}
                                        </Box>
                                    );
                                }}
                            />
                            {scheme.map((code) => (
                                <BarSeries
                                    key={code}
                                    dataKey={`g${code}`}
                                    name={groupName(code)}
                                    stackId="groups"
                                    fill={GROUP_COLORS[code]}
                                    stroke="#ffffff"
                                    strokeWidth={1}
                                    isAnimationActive={false}
                                />
                            ))}
                        </BarChart>
                    </ResponsiveContainer>
                </Box>
            )}

            <Box
                component="ul"
                aria-label={t("multi.legend")}
                sx={{
                    listStyle: "none",
                    m: 0,
                    mt: 1,
                    p: 0,
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "4px 16px",
                    fontSize: 14,
                }}
            >
                {scheme.map((code) => (
                    <Box component="li" key={code}>
                        <Swatch code={code} />
                        {groupName(code)}
                    </Box>
                ))}
            </Box>

            {belowMinimum.length > 0 && (
                <Box sx={{ mt: 1.5, fontSize: 14, color: "text.secondary" }}>
                    {t("multi.belowMinimum", { count: belowMinimum.length })}
                </Box>
            )}

            <Button
                variant="outlined"
                size="small"
                sx={{ mt: 2 }}
                aria-expanded={showTable}
                aria-controls="zn-multi-table"
                onClick={() => setShowTable((v) => !v)}
            >
                {showTable ? t("multi.hideTable") : t("multi.showTable")}
            </Button>
            {showTable && (
                <Box
                    id="zn-multi-table"
                    ref={tableRegion}
                    role="region"
                    aria-label={t("multi.tableLabel")}
                    tabIndex={0}
                    sx={{
                        mt: 1,
                        overflow: "auto",
                        maxHeight: "50vh",
                        border: "1px solid",
                        borderColor: "divider",
                        borderRadius: 1,
                    }}
                >
                    <Box
                        component="table"
                        sx={{
                            borderCollapse: "collapse",
                            width: "100%",
                            fontSize: 14,
                            "& th, & td": {
                                px: 1.5,
                                py: 0.75,
                                textAlign: "left",
                                borderBottom: "1px solid",
                                borderColor: "divider",
                            },
                            "& th": {
                                position: "sticky",
                                top: 0,
                                bgcolor: "background.paper",
                                zIndex: 1,
                            },
                            "& .num": {
                                textAlign: "right",
                                whiteSpace: "nowrap",
                                fontVariantNumeric: "tabular-nums",
                            },
                        }}
                    >
                        <thead>
                            <tr>{columnHeads}</tr>
                        </thead>
                        <tbody>
                            {drawn.map((bar) => (
                                <tr key={bar.key}>
                                    <th scope="row">{bar.name}</th>
                                    <td className="num">{bar.n}</td>
                                    {bar.groups.map((g) => (
                                        <td key={g.code} className="num">
                                            {numbers.format(g.share * 100)}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </Box>
                </Box>
            )}

            <FormControl
                component="fieldset"
                variant="standard"
                sx={{ mt: 2.5, width: "100%" }}
            >
                <FormLabel component="legend" sx={{ fontWeight: 700 }}>
                    {t("multi.pickTitle", {
                        shown: drawn.length,
                        total: bars.length,
                    })}
                </FormLabel>
                <FilterInfo
                    subject="combinations"
                    name={tHelp("names.combinations")}
                    id="zn-multi-picks-info"
                >
                    <Box component="span" sx={{ fontSize: 14 }}>
                        {tHelp("names.combinationsHint")}
                    </Box>
                </FilterInfo>
                <Box sx={{ my: 0.5 }}>
                    <Button
                        size="small"
                        disabled={drawn.length === bars.length}
                        onClick={() => update((s) => withDrawn(s, bars, bars))}
                    >
                        {t("multi.drawAll")}
                    </Button>
                </Box>
                <FormGroup
                    sx={{
                        flexWrap: "nowrap",
                        maxHeight: phone ? undefined : narrow ? 360 : 320,
                        overflowY: phone ? undefined : "auto",
                    }}
                >
                    {listed.map((bar) => (
                        <FormControlLabel
                            key={bar.key}
                            sx={{ alignItems: "flex-start", mr: 0 }}
                            control={
                                <Checkbox
                                    checked={drawn.includes(bar)}
                                    onChange={(e) =>
                                        choose(bar, e.target.checked)
                                    }
                                />
                            }
                            label={
                                <Box component="span" sx={{ pt: 1 }}>
                                    {labelOf(bar)}
                                </Box>
                            }
                        />
                    ))}
                </FormGroup>
            </FormControl>
            {phone && (showAllPicks || listed.length < bars.length) && (
                <Button
                    variant="outlined"
                    size="small"
                    sx={{ mt: 1 }}
                    onClick={() => setShowAllPicks((v) => !v)}
                >
                    {showAllPicks
                        ? t("multi.showFewer")
                        : t("multi.showAll", { n: bars.length })}
                </Button>
            )}
        </Box>
    );
}

function Swatch({ code }: { code: number }): ReactElement {
    return (
        <Box
            component="span"
            aria-hidden="true"
            sx={{
                display: "inline-block",
                width: 12,
                height: 12,
                mr: 0.75,
                borderRadius: "2px",
                bgcolor: GROUP_COLORS[code],
                verticalAlign: "baseline",
            }}
        />
    );
}
