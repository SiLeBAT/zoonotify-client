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
    FormControlLabel,
    TextField,
    Typography,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import { useT } from "../../../i18n/useT";
import { FilterInfo } from "../../help/FilterInfo";
import { MINIMUM_N } from "../../minimumN";
import { listedPicks, touchedRows } from "../../pickCap";
import { ViewProps } from "../../model";
import { ExplorerUrlState, serializeCombination } from "../../urlState";
import { TypingBarChart } from "./TypingBarChart";
import { chartSvgProps } from "./chartProps";
import { CombinationGroup, labelOf, typingKind } from "./chartData";
import { buildChartModel, ChartModel } from "./models";
import { TypingRow } from "./rows";

/** The chart needs room for its labels; below this the page scrolls sideways instead. */
const MIN_WIDTH = 320;
const FALLBACK_WIDTH = 900;

/** The element's content width, kept current while the window resizes (the fallback in jsdom). */
function useWidth(): [React.RefObject<HTMLDivElement>, number] {
    const ref = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(FALLBACK_WIDTH);
    useEffect(() => {
        const element = ref.current;
        if (!element) return undefined;
        const measure = (): void => {
            const w = Math.floor(element.getBoundingClientRect().width);
            if (w > 0) setWidth(Math.max(MIN_WIDTH, w));
        };
        measure();
        if (typeof ResizeObserver === "undefined") return undefined;
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, []);
    return [ref, width];
}

/**
 * New picks after one combination is ticked or unticked: the drawn set is written as `combination`
 * picks and the rest as `hideCombination` (the URL writer keeps the shorter list). Everything
 * drawn means no picks at all.
 */
export function withDrawn(
    state: ExplorerUrlState,
    pickable: CombinationGroup[],
    drawn: CombinationGroup[]
): ExplorerUrlState {
    if (drawn.length === pickable.length)
        return { ...state, combinations: [], hiddenCombinations: [] };
    const keys = new Set(drawn.map((g) => g.key));
    return {
        ...state,
        combinations: drawn.map((g) => g.combination),
        hiddenCombinations: pickable
            .filter((g) => !keys.has(g.key))
            .map((g) => g.combination),
    };
}

export function TypingChartView(props: ViewProps<TypingRow>): ReactElement {
    const { slice, state, update, organism, language } = props;
    const { t } = useT("new/Explorer");
    const kind = typingKind(organism.en);
    const model = useMemo(
        () => buildChartModel(slice.rows, state, kind),
        [slice.rows, state, kind]
    );
    const numbers = useMemo(() => new Intl.NumberFormat(language), [language]);
    const [ref, width] = useWidth();
    const theme = useTheme();
    // Below 900 px each name sits above its bar (as in Substances and Multi-resistance).
    const compact = useMediaQuery(theme.breakpoints.down("md"));
    const chart = model ? chartSvgProps(model, organism.en, t, numbers) : null;
    if (!model) return <Typography>{t("states.empty")}</Typography>;

    const setYear = (year: number): void => update((s) => ({ ...s, year }));
    const toggle = (group: CombinationGroup, on: boolean): void => {
        const drawnKeys = new Set(model.drawn.map((g) => g.key));
        if (on) drawnKeys.add(group.key);
        else drawnKeys.delete(group.key);
        const drawn = model.pickable.filter((g) => drawnKeys.has(g.key));
        update((s) => withDrawn(s, model.pickable, drawn));
    };

    return (
        <Box sx={{ display: "grid", gap: 2 }}>
            <Box
                sx={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 2,
                    alignItems: "flex-start",
                }}
            >
                <TextField
                    select
                    size="small"
                    label={t("typing.year")}
                    value={model.year}
                    onChange={(e) => setYear(Number(e.target.value))}
                    SelectProps={{ native: true }}
                    sx={{ minWidth: 140 }}
                >
                    {model.years.map((y) => (
                        <option key={y} value={y}>
                            {y}
                        </option>
                    ))}
                </TextField>
                <CombinationPicker
                    model={model}
                    numbers={numbers}
                    onToggle={toggle}
                    onAll={() =>
                        update((s) =>
                            withDrawn(s, model.pickable, model.pickable)
                        )
                    }
                    onNone={() =>
                        update((s) => withDrawn(s, model.pickable, []))
                    }
                />
            </Box>
            <Box ref={ref} sx={{ minWidth: 0 }}>
                {model.drawn.length === 0 || !chart ? (
                    <Typography role="status">
                        {t("typing.noneDrawn")}
                    </Typography>
                ) : (
                    <>
                        <TypingBarChart
                            {...chart}
                            width={width}
                            compact={compact}
                        />
                        <Box
                            component="ul"
                            aria-label={t("typing.legend")}
                            sx={{
                                listStyle: "none",
                                m: 0,
                                mt: 1,
                                p: 0,
                                display: "flex",
                                flexWrap: "wrap",
                                gap: "4px 16px",
                                fontSize: 13,
                            }}
                        >
                            {chart.legend.map((entry) => (
                                <li
                                    key={entry.name}
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 6,
                                    }}
                                >
                                    <span
                                        aria-hidden="true"
                                        style={{
                                            width: 13,
                                            height: 13,
                                            background: entry.color,
                                            flex: "none",
                                        }}
                                    />
                                    <span
                                        style={{
                                            fontStyle: entry.italic
                                                ? "italic"
                                                : "normal",
                                        }}
                                    >
                                        {entry.name}
                                    </span>
                                </li>
                            ))}
                        </Box>
                    </>
                )}
            </Box>
        </Box>
    );
}

interface PickerProps {
    model: ChartModel;
    numbers: Intl.NumberFormat;
    onToggle: (group: CombinationGroup, on: boolean) => void;
    onAll: () => void;
    onNone: () => void;
}

/** The combinations of the year: N >= 10 as checkboxes, the rest listed and disabled. */
function CombinationPicker({
    model,
    numbers,
    onToggle,
    onAll,
    onNone,
}: PickerProps): ReactElement {
    const { t } = useT("new/Explorer");
    const { t: tHelp } = useT("new/Help");
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const [showAll, setShowAll] = useState(false);
    const drawn = new Set(model.drawn.map((g) => g.key));
    const everything = [...model.pickable, ...model.belowMinimum];
    const listed = listedPicks(
        everything,
        touchedRows(model.pickable, model.drawn),
        phone && !showAll
    );
    const idFor = useCallback(
        (g: CombinationGroup) => serializeCombination(g.combination),
        []
    );
    return (
        <Box
            component="details"
            sx={{
                flex: "1 1 320px",
                minWidth: 0,
                border: "1px solid",
                borderColor: "divider",
                borderRadius: 1,
                px: 1.5,
                py: 0.5,
            }}
        >
            <Box component="summary" sx={{ cursor: "pointer", py: 0.5 }}>
                {t("typing.combinations", {
                    shown: model.drawn.length,
                    total: model.pickable.length,
                })}
            </Box>
            <FilterInfo
                subject="combinations"
                name={tHelp("names.combinations")}
                id="zn-typing-picks-info"
            >
                <Box component="span" sx={{ fontSize: 14 }}>
                    {tHelp("names.combinationsHint")}
                </Box>
            </FilterInfo>
            <Box sx={{ display: "flex", gap: 1, py: 1 }}>
                <Button size="small" variant="outlined" onClick={onAll}>
                    {t("typing.selectAll")}
                </Button>
                <Button size="small" variant="outlined" onClick={onNone}>
                    {t("typing.deselectAll")}
                </Button>
            </Box>
            <Box
                component="ul"
                aria-label={t("typing.combinationsList")}
                sx={{
                    listStyle: "none",
                    m: 0,
                    p: 0,
                    maxHeight: phone ? undefined : 280,
                    overflowY: phone ? undefined : "auto",
                }}
            >
                {listed.map((group) => {
                    const disabled = group.n < MINIMUM_N;
                    return (
                        <li key={idFor(group)}>
                            <FormControlLabel
                                disabled={disabled}
                                control={
                                    <Checkbox
                                        size="small"
                                        checked={drawn.has(group.key)}
                                        onChange={(e) =>
                                            onToggle(group, e.target.checked)
                                        }
                                    />
                                }
                                label={
                                    disabled
                                        ? `${labelOf(group)}, ${t(
                                              "typing.nLabel",
                                              {
                                                  n: numbers.format(group.n),
                                              }
                                          )} (${t("typing.belowMinimum")})`
                                        : `${labelOf(group)}, ${t(
                                              "typing.nLabel",
                                              {
                                                  n: numbers.format(group.n),
                                              }
                                          )}`
                                }
                            />
                        </li>
                    );
                })}
            </Box>
            {phone && (showAll || listed.length < everything.length) && (
                <Button
                    variant="outlined"
                    size="small"
                    sx={{ mb: 1 }}
                    onClick={() => setShowAll((v) => !v)}
                >
                    {showAll
                        ? t("typing.showFewer")
                        : t("typing.showAll", { n: everything.length })}
                </Button>
            )}
        </Box>
    );
}
