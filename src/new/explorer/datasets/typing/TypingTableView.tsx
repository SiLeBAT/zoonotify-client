import React, { ReactElement, useMemo } from "react";
import { Box } from "@mui/material";
import { useT } from "../../../i18n/useT";
import { ViewProps } from "../../model";
import { countFor, labelOf, shareOf, typingKind } from "./chartData";
import { subtypeName } from "./labels";
import { buildTableModel } from "./models";
import { TypingRow } from "./rows";

/**
 * The typing table: one row per combination and sampling year with its N, then the isolates and
 * share of each of the ten most frequent subtypes and of the rest. Scrolls inside its own box.
 */
export function TypingTableView({
    rows,
    organism,
    language,
}: ViewProps<TypingRow>): ReactElement {
    const { t } = useT("new/Explorer");
    const kind = typingKind(organism.en);
    const model = useMemo(() => buildTableModel(rows, kind), [rows, kind]);
    const numbers = useMemo(
        () => new Intl.NumberFormat(language, { maximumFractionDigits: 1 }),
        [language]
    );
    const name = subtypeName(t, kind);

    return (
        <Box
            role="region"
            aria-label={t("typing.tableLabel")}
            tabIndex={0}
            sx={{
                overflow: "auto",
                maxHeight: "70vh",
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
                        whiteSpace: "nowrap",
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
                        fontVariantNumeric: "tabular-nums",
                    },
                }}
            >
                <thead>
                    <tr>
                        <th scope="col">{t("typing.columns.year")}</th>
                        <th scope="col">{t("typing.columns.combination")}</th>
                        <th scope="col" className="num">
                            {t("typing.columns.n")}
                        </th>
                        {model.legend.map((subtype) => (
                            <th key={subtype} scope="col" className="num">
                                {name(subtype)}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {model.groups.map((group) => (
                        <tr key={`${group.year}|${group.key}`}>
                            <td>{group.year}</td>
                            <th
                                scope="row"
                                style={{ position: "static", fontWeight: 400 }}
                            >
                                {labelOf(group)}
                            </th>
                            <td className="num">{numbers.format(group.n)}</td>
                            {model.legend.map((subtype) => {
                                const count = countFor(
                                    group,
                                    subtype,
                                    model.legend
                                );
                                return (
                                    <td key={subtype} className="num">
                                        {t("typing.cell", {
                                            count: numbers.format(count),
                                            share: numbers.format(
                                                shareOf(count, group)
                                            ),
                                        })}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </Box>
        </Box>
    );
}
