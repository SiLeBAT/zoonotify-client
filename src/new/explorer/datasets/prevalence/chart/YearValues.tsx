import React, { ReactElement } from "react";
import { Box } from "@mui/material";
import { useT } from "../../../../i18n/useT";
import { Series, SERIES_COLORS } from "./series";

/** The numbers of one year for every pick: what the tooltip and the keyboard read-out both show. */
export function YearValues({
    year,
    picks,
    language,
}: {
    year: number;
    picks: Series[];
    language: string;
}): ReactElement {
    const { t } = useT("new/Explorer");
    const fmt = new Intl.NumberFormat(language, { maximumFractionDigits: 2 });
    const count = new Intl.NumberFormat(language, { maximumFractionDigits: 0 });
    return (
        <Box component="div">
            <Box component="p" sx={{ m: 0, fontWeight: 700 }}>
                {year}
            </Box>
            <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
                {picks.map((s, i) => {
                    const p = s.points.find((q) => q.year === year);
                    return (
                        <Box component="li" key={s.key} sx={{ mt: 0.5 }}>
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
                            <strong>{s.label}</strong>
                            {": "}
                            {p
                                ? t("prevalence.chart.values", {
                                      percent: fmt.format(p.percent),
                                      ciMin:
                                          p.ciMin === null
                                              ? "–"
                                              : fmt.format(p.ciMin),
                                      ciMax:
                                          p.ciMax === null
                                              ? "–"
                                              : fmt.format(p.ciMax),
                                      samples:
                                          p.samples === null
                                              ? "–"
                                              : count.format(p.samples),
                                      positives:
                                          p.positives === null
                                              ? "–"
                                              : count.format(p.positives),
                                  })
                                : t("prevalence.chart.noValue")}
                        </Box>
                    );
                })}
            </Box>
        </Box>
    );
}
