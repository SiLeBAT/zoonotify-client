import React, { ReactElement } from "react";
import { Box } from "@mui/material";
import { useT } from "../../../../i18n/useT";
import { SERIES_COLORS } from "../../prevalence/chart/series";
import { Group } from "./data";

/**
 * The numbers of one substance for the picked combinations: what the tooltip (`only` = one bar)
 * and the keyboard read-out (every bar) both show.
 */
export function SubstanceValues({
    substance,
    picks,
    language,
    only,
}: {
    substance: string;
    picks: Group[];
    language: string;
    only?: number;
}): ReactElement {
    const { t } = useT("new/Explorer");
    const fmt = new Intl.NumberFormat(language, { maximumFractionDigits: 2 });
    const whole = new Intl.NumberFormat(language, { maximumFractionDigits: 0 });
    return (
        <Box component="div">
            <Box component="p" sx={{ m: 0, fontWeight: 700 }}>
                {substance}
            </Box>
            <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
                {picks.map((g, i) => {
                    if (only !== undefined && only !== i) return null;
                    const bar = g.bars.find(
                        (b) => b.substance === substance && b.plotted
                    );
                    return (
                        <Box component="li" key={g.key} sx={{ mt: 0.5 }}>
                            <Box
                                component="span"
                                aria-hidden="true"
                                sx={{
                                    display: "inline-block",
                                    width: 10,
                                    height: 10,
                                    mr: 0.75,
                                    bgcolor: SERIES_COLORS[i],
                                }}
                            />
                            {g.label}:{" "}
                            {bar && bar.rate !== null
                                ? t("resistance.substances.values", {
                                      rate: fmt.format(bar.rate),
                                      ciMin:
                                          bar.ciMin === null
                                              ? "–"
                                              : fmt.format(bar.ciMin),
                                      ciMax:
                                          bar.ciMax === null
                                              ? "–"
                                              : fmt.format(bar.ciMax),
                                      tested:
                                          bar.tested === null
                                              ? "?"
                                              : whole.format(bar.tested),
                                      resistant:
                                          bar.resistant === null
                                              ? "?"
                                              : whole.format(bar.resistant),
                                  })
                                : t("resistance.substances.noValue")}
                        </Box>
                    );
                })}
            </Box>
        </Box>
    );
}
