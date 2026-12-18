import React, {
    KeyboardEvent,
    ReactElement,
    useCallback,
    useDeferredValue,
    useEffect,
    memo,
    useMemo,
    useRef,
    useState,
    startTransition,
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
    Bar,
    BarChart,
    CartesianGrid,
    ErrorBar,
    LabelList,
    ReferenceArea,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { useT } from "../../../../i18n/useT";
import { FilterInfo } from "../../../help/FilterInfo";
import { ViewProps } from "../../../model";
import { Combination } from "../../../urlState";
import { SERIES_COLORS } from "../../prevalence/chart/series";
import { ResistanceRow } from "../rows";
import {
    buildGroups,
    chartRows,
    Group,
    hasSpecies,
    listedGroups,
    MAX_PICKS,
    resolvePicks,
    resolveYear,
    togglePick,
    yearsOf,
} from "./data";
import { SubstanceValues } from "./SubstanceValues";

type Notice = "" | "cap" | "last";

/** Pixels one substance needs on the axis, by the number of bars it holds. */
const columnWidth = (bars: number): number => Math.max(34, bars * 14 + 18);
/** A horizontal bar with the label above it, and the gap between two bars. */
const BAR = 12;
const BAR_GAP = 18;

/** One row of the pick list; memoised so a pick re-renders only the rows that change. */
const PickRow = memo(function PickRow({
    group,
    index,
    language,
    onToggle,
}: {
    group: Group;
    index: number;
    language: string;
    onToggle: (group: Group) => void;
}): ReactElement {
    const { t } = useT("new/Explorer");
    const n =
        group.n === null
            ? "?"
            : new Intl.NumberFormat(language).format(group.n);
    return (
        <FormControlLabel
            sx={{ alignItems: "flex-start", mr: 0 }}
            control={
                <Checkbox
                    checked={index !== -1}
                    disabled={!group.plotted}
                    onChange={() => onToggle(group)}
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
                                bgcolor: SERIES_COLORS[index],
                            }}
                        />
                    )}
                    {group.label}
                    <Box component="span" sx={{ color: "text.secondary" }}>
                        {" ("}
                        {group.plotted
                            ? `N=${n}`
                            : t("resistance.substances.notPlotted", { n })}
                        )
                    </Box>
                </Box>
            }
        />
    );
});

/** Cuts a label to what fits `width` px at 11 px type, with an ellipsis. */
export function fitLabel(text: string, width: number): string {
    const chars = Math.max(8, Math.floor(width / 6));
    return text.length <= chars ? text : `${text.slice(0, chars - 1)}…`;
}

/** The Substances view: for one year, a bar per picked combination for every substance. */
export function SubstancesView({
    rows,
    state,
    update,
    organism,
    language,
}: ViewProps<ResistanceRow>): ReactElement {
    const { t } = useT("new/Explorer");
    const { t: tHelp } = useT("new/Help");
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    // Below 900 px the bars lie down and each carries its combination's name above it.
    const compact = useMediaQuery(theme.breakpoints.down("md"));
    const [showAll, setShowAll] = useState(false);
    const [notice, setNotice] = useState<Notice>("");
    const [active, setActive] = useState<string | null>(null);

    const years = useMemo(() => yearsOf(rows), [rows]);
    // The select answers at once; the data, the pick list and the chart follow a moment later.
    const [localYear, setLocalYear] = useState<number | null>(null);
    useEffect(() => setLocalYear(null), [state.year]);
    const chosenYear = resolveYear(localYear ?? state.year, years) ?? 0;
    const year = useDeferredValue(chosenYear);
    const withSpecies = useMemo(() => hasSpecies(rows), [rows]);
    const groups = useMemo(
        () => buildGroups(rows, year, withSpecies),
        [rows, year, withSpecies]
    );
    // A pick shows at once from here; the URL (and with it the rail) follows as a low-priority
    // update, so a pick never waits for the whole page to render (200 ms budget).
    const [local, setLocal] = useState<Combination[] | null>(null);
    useEffect(() => setLocal(null), [state.combinations]);
    const wanted = local ?? state.combinations;
    const picks = useMemo(() => resolvePicks(wanted, groups), [wanted, groups]);
    // The chart follows a pick a moment later, so the pick list answers at once.
    const drawn = useDeferredValue(picks);
    const { substances, data } = useMemo(() => chartRows(drawn), [drawn]);
    const listed = listedGroups(groups, picks, phone && !showAll);
    const hiddenCount = groups.length - listed.length;
    const count = new Intl.NumberFormat(language);
    const current =
        active !== null && substances.includes(active) ? active : null;

    const choose = useCallback(
        (target: Group): void => {
            const result = togglePick(picks, target);
            if (result.kind !== "changed") {
                setNotice(result.kind);
                return;
            }
            setNotice("");
            const combinations = result.picks.map((p) => p.combination);
            setLocal(combinations);
            startTransition(() => update((s) => ({ ...s, combinations })));
        },
        [picks, update]
    );

    // Stable for the memoised rows: reads the latest picks through a ref.
    const chooseRef = useRef(choose);
    chooseRef.current = choose;
    const toggle = useCallback(
        (target: Group): void => chooseRef.current(target),
        []
    );

    const onYear = (value: string): void => {
        setNotice("");
        setLocalYear(Number(value));
        startTransition(() => update((s) => ({ ...s, year: Number(value) })));
    };

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
        if (substances.length === 0) return;
        const at = current === null ? 0 : substances.indexOf(current);
        let next = at;
        if (event.key === "ArrowLeft" || event.key === "ArrowUp")
            next = Math.max(0, at - 1);
        else if (event.key === "ArrowRight" || event.key === "ArrowDown")
            next = Math.min(substances.length - 1, at + 1);
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = substances.length - 1;
        else return;
        event.preventDefault();
        setActive(substances[next]);
    };

    const hintId = "zn-substances-hint";
    const summary = {
        organism: organism.label,
        year,
        names: drawn.map((p) => p.label).join("; "),
    };
    const tooltipRows = (substance: string): ReactElement => (
        <SubstanceValues
            substance={substance}
            picks={drawn}
            language={language}
        />
    );

    const chartHeight = compact
        ? 56 + substances.length * (drawn.length * (BAR + BAR_GAP) + BAR_GAP)
        : phone
        ? 280
        : 380;
    const chartWidthMin = compact
        ? 0
        : Math.max(0, substances.length * columnWidth(drawn.length) + 70);
    const labelWidth = phone ? 250 : 420;

    // Memoised: a pick-list or URL update that leaves the chart as it is does not redraw it.
    const chart = useMemo(() => {
        const barsFor = (): ReactElement[] =>
            drawn.map((g, i) => (
                <Bar
                    key={g.key}
                    dataKey={`v${i}`}
                    fill={SERIES_COLORS[i]}
                    barSize={compact ? BAR : undefined}
                    isAnimationActive={false}
                >
                    <ErrorBar
                        dataKey={`e${i}`}
                        width={4}
                        strokeWidth={1.25}
                        stroke="#10202e"
                        direction={compact ? "x" : "y"}
                    />
                    {compact && (
                        <LabelList
                            dataKey={`v${i}`}
                            content={(props) => {
                                const { x, y, value } = props as {
                                    x?: number;
                                    y?: number;
                                    value?: number;
                                };
                                if (value === undefined || value === null)
                                    return null;
                                return (
                                    <text
                                        x={(x ?? 0) + 2}
                                        y={(y ?? 0) - 4}
                                        fontSize={11}
                                        fill={SERIES_COLORS[i]}
                                        data-testid="bar-label"
                                    >
                                        {fitLabel(g.label, labelWidth)}
                                    </text>
                                );
                            }}
                        />
                    )}
                </Bar>
            ));
        return (
            <ResponsiveContainer width="100%" height="100%">
                <BarChart
                    data={data}
                    layout={compact ? "vertical" : "horizontal"}
                    accessibilityLayer={false}
                    barGap={compact ? BAR_GAP : 2}
                    barCategoryGap={compact ? BAR_GAP : "12%"}
                    margin={{
                        top: 8,
                        right: phone ? 16 : 24,
                        bottom: 4,
                        left: 0,
                    }}
                >
                    <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={compact}
                        horizontal={!compact}
                    />
                    {compact ? (
                        <>
                            <XAxis
                                type="number"
                                domain={[0, 100]}
                                tickFormatter={(v: number) => `${v} %`}
                                tick={{ fontSize: 11 }}
                            />
                            <YAxis
                                type="category"
                                dataKey="substance"
                                width={44}
                                interval={0}
                                tick={{ fontSize: 11 }}
                            />
                        </>
                    ) : (
                        <>
                            <XAxis
                                type="category"
                                dataKey="substance"
                                interval={0}
                                tick={{ fontSize: 12 }}
                            />
                            <YAxis
                                type="number"
                                domain={[0, 100]}
                                width={52}
                                tickFormatter={(v: number) => `${v} %`}
                                tick={{ fontSize: 13 }}
                            />
                        </>
                    )}
                    <Tooltip
                        isAnimationActive={false}
                        shared={false}
                        cursor={false}
                        content={({ active: on, payload }) => {
                            const hovered = payload?.[0]?.payload?.substance as
                                | string
                                | undefined;
                            const key = payload?.[0]?.dataKey as
                                | string
                                | undefined;
                            const index = key ? Number(key.slice(1)) : NaN;
                            if (!on || hovered === undefined) return null;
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
                                    <SubstanceValues
                                        substance={hovered}
                                        picks={drawn}
                                        only={
                                            Number.isNaN(index)
                                                ? undefined
                                                : index
                                        }
                                        language={language}
                                    />
                                </Box>
                            );
                        }}
                    />
                    {current !== null &&
                        (compact ? (
                            <ReferenceArea
                                y1={current}
                                y2={current}
                                fill="#566676"
                                fillOpacity={0.12}
                                ifOverflow="visible"
                            />
                        ) : (
                            <ReferenceArea
                                x1={current}
                                x2={current}
                                fill="#566676"
                                fillOpacity={0.12}
                                ifOverflow="visible"
                            />
                        ))}
                    {barsFor()}
                </BarChart>
            </ResponsiveContainer>
        );
    }, [data, drawn, compact, phone, current, language, labelWidth]);

    return (
        <Box>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, mb: 1 }}>
                <TextField
                    select
                    size="small"
                    label={t("resistance.substances.year")}
                    value={String(chosenYear)}
                    onChange={(e) => onYear(e.target.value)}
                    SelectProps={{ native: true }}
                    InputLabelProps={{ shrink: true }}
                    sx={{ minWidth: 160 }}
                >
                    {years.map((y) => (
                        <option key={y} value={y}>
                            {y}
                        </option>
                    ))}
                </TextField>
            </Box>

            <FilterInfo
                subject="substance"
                name={t("resistance.substances.axis")}
                id="zn-substances-info"
            >
                <Box component="span" sx={{ fontWeight: 700, fontSize: 14 }}>
                    {t("resistance.substances.axis")}
                </Box>
            </FilterInfo>

            {drawn.length === 0 ? (
                <Box role="status" sx={{ my: 2 }}>
                    {t("resistance.substances.nothing", { year })}
                </Box>
            ) : (
                <>
                    <Box sx={{ overflowX: "auto", maxWidth: "100%" }}>
                        <Box
                            role="group"
                            tabIndex={0}
                            aria-label={t(
                                "resistance.substances.label",
                                summary
                            )}
                            aria-describedby={hintId}
                            onKeyDown={onKeyDown}
                            onFocus={() => {
                                if (current === null)
                                    setActive(substances[0] ?? null);
                            }}
                            sx={{
                                width: "100%",
                                minWidth: chartWidthMin,
                                height: chartHeight,
                                borderRadius: 1,
                                "&:focus-visible": {
                                    outline: "3px solid",
                                    outlineColor: "primary.main",
                                    outlineOffset: 2,
                                },
                            }}
                        >
                            {chart}
                        </Box>
                    </Box>
                    <Box
                        id={hintId}
                        sx={{ mt: 1, fontSize: 13, color: "text.secondary" }}
                    >
                        {t("resistance.substances.hint")}
                    </Box>
                    <Box
                        role="status"
                        aria-live="polite"
                        aria-atomic="true"
                        data-testid="chart-readout"
                        sx={{ mt: 1, minHeight: 24, fontSize: 14 }}
                    >
                        {current !== null && tooltipRows(current)}
                    </Box>
                    <Box
                        component="ul"
                        aria-label={t("resistance.substances.legend")}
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
                        {drawn.map((g, i) => (
                            <Box component="li" key={g.key}>
                                <Box
                                    component="span"
                                    aria-hidden="true"
                                    sx={{
                                        display: "inline-block",
                                        width: 14,
                                        height: 10,
                                        mr: 1,
                                        bgcolor: SERIES_COLORS[i],
                                    }}
                                />
                                {g.label}
                                <Box
                                    component="span"
                                    sx={{ color: "text.secondary" }}
                                >
                                    {" "}
                                    (N={g.n === null ? "?" : count.format(g.n)})
                                </Box>
                            </Box>
                        ))}
                    </Box>
                </>
            )}

            <FormControl
                component="fieldset"
                variant="standard"
                sx={{ mt: 2.5, width: "100%" }}
            >
                <FormLabel component="legend" sx={{ fontWeight: 700 }}>
                    {t("resistance.substances.pickTitle", {
                        count: picks.length,
                        max: MAX_PICKS,
                    })}
                </FormLabel>
                {/* A sibling of the legend, which must stay the fieldset's first child. */}
                <FilterInfo
                    subject="combinations"
                    name={tHelp("names.combinations")}
                    id="zn-substances-picks-info"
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
                        t(`resistance.substances.notice.${notice}`, {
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
                    {listed.map((g) => (
                        <PickRow
                            key={g.key}
                            group={g}
                            index={picks.indexOf(g)}
                            language={language}
                            onToggle={toggle}
                        />
                    ))}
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
                        ? t("resistance.substances.showFewer")
                        : t("resistance.substances.showAll", {
                              n: groups.length,
                          })}
                </Button>
            )}
        </Box>
    );
}
