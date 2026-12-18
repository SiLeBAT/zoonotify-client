import React, { ReactElement } from "react";
import {
    Box,
    Checkbox,
    FormControlLabel,
    FormGroup,
    Link,
    Typography,
} from "@mui/material";
import { useT } from "../i18n/useT";
import { countsFor } from "./filtering";
import { Evaluation, Selection } from "./model";
import { FILTER_KEYS, FilterKey, TOKENS } from "./tokens";

interface EvaluationsRailProps {
    rows: readonly Evaluation[];
    selection: Selection;
    onChange: (key: FilterKey, values: string[]) => void;
    onReset: () => void;
    /** Prefix for element ids (the rail can be on the page and in the filter page at once). */
    idPrefix: string;
}

/**
 * The rail: one checklist per coded filter, everything selected by default, counts under the
 * other filters. Looks like the explorer's rail; changes apply at once.
 */
export function EvaluationsRail({
    rows,
    selection,
    onChange,
    onReset,
    idPrefix,
}: EvaluationsRailProps): ReactElement {
    const { t } = useT("new/Evaluations");
    return (
        <Box sx={{ display: "grid", gap: 2.5 }}>
            {FILTER_KEYS.map((key) => {
                const counts = countsFor(rows, key, selection);
                const headingId = `${idPrefix}-${key}`;
                const narrowed = selection[key].length < TOKENS[key].length;
                return (
                    <Box
                        key={key}
                        component="section"
                        aria-labelledby={headingId}
                    >
                        <Typography
                            component="h3"
                            variant="subtitle2"
                            id={headingId}
                        >
                            {t(`filters.${key}`)}
                            {!narrowed && (
                                <Typography
                                    component="span"
                                    variant="body2"
                                    color="text.secondary"
                                >
                                    {" · "}
                                    {t("rail.all")}
                                </Typography>
                            )}
                        </Typography>
                        <FormGroup
                            role="group"
                            aria-labelledby={headingId}
                            sx={{
                                maxHeight: 220,
                                overflowY: "auto",
                                flexWrap: "nowrap",
                                mt: 0.5,
                            }}
                        >
                            {TOKENS[key].map((code) => (
                                <FormControlLabel
                                    key={code}
                                    sx={{ mr: 0 }}
                                    control={
                                        <Checkbox
                                            size="small"
                                            checked={selection[key].includes(
                                                code
                                            )}
                                            onChange={(e) =>
                                                onChange(
                                                    key,
                                                    e.target.checked
                                                        ? [
                                                              ...selection[key],
                                                              code,
                                                          ]
                                                        : selection[key].filter(
                                                              (v) => v !== code
                                                          )
                                                )
                                            }
                                        />
                                    }
                                    label={
                                        <Box
                                            component="span"
                                            sx={{
                                                display: "flex",
                                                gap: 1,
                                                justifyContent: "space-between",
                                            }}
                                        >
                                            <span>{t(`tokens.${code}`)}</span>
                                            <Box
                                                component="span"
                                                sx={{
                                                    color: "text.secondary",
                                                    fontVariantNumeric:
                                                        "tabular-nums",
                                                }}
                                            >
                                                {counts[code]}
                                            </Box>
                                        </Box>
                                    }
                                />
                            ))}
                        </FormGroup>
                    </Box>
                );
            })}
            <Link
                component="button"
                type="button"
                underline="always"
                onClick={onReset}
                sx={{ justifySelf: "start" }}
            >
                {t("rail.reset")}
            </Link>
        </Box>
    );
}
