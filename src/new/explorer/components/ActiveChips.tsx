import React, { ReactElement } from "react";
import { Box, Chip } from "@mui/material";
import { useT } from "../../i18n/useT";
import { DatasetDefinition } from "../model";
import {
    displayName,
    ExplorerUrlState,
    FILTER_KEYS,
    Language,
    Vocabulary,
} from "../urlState";

interface ActiveChipsProps {
    dataset: DatasetDefinition;
    state: ExplorerUrlState;
    vocabulary: Vocabulary;
    language: Language;
    update: (change: (s: ExplorerUrlState) => ExplorerUrlState) => void;
}

/** A removable chip for every ticked value and for a year range that is set. */
export function ActiveChips({
    dataset,
    state,
    vocabulary,
    language,
    update,
}: ActiveChipsProps): ReactElement | null {
    const { t } = useT("new/Explorer");
    const chips: { id: string; label: string; remove: () => void }[] = [];
    for (const { key, labelKey } of dataset.dimensions) {
        if (!FILTER_KEYS.includes(key)) continue;
        for (const value of state.filters[key]) {
            const shown =
                displayName(vocabulary, key, value, language) ?? value;
            chips.push({
                id: `${key}:${value}`,
                label: `${t(labelKey)}: ${shown}`,
                remove: () =>
                    update((s) => ({
                        ...s,
                        filters: {
                            ...s.filters,
                            [key]: s.filters[key].filter((v) => v !== value),
                        },
                    })),
            });
        }
    }
    if (state.yearFrom !== undefined || state.yearTo !== undefined) {
        chips.push({
            id: "years",
            label: t("active.years", {
                from: state.yearFrom ?? "…",
                to: state.yearTo ?? "…",
            }),
            remove: () =>
                update((s) => ({
                    ...s,
                    yearFrom: undefined,
                    yearTo: undefined,
                })),
        });
    }
    if (chips.length === 0) return null;
    return (
        <Box
            component="ul"
            aria-label={t("active.label")}
            sx={{
                display: "flex",
                flexWrap: "wrap",
                gap: 0.75,
                listStyle: "none",
                m: 0,
                p: 0,
            }}
        >
            {chips.map((chip) => (
                <li key={chip.id}>
                    <Chip
                        component="button"
                        type="button"
                        label={`${chip.label} ×`}
                        aria-label={t("active.remove", { name: chip.label })}
                        onClick={chip.remove}
                        size="small"
                        sx={{ bgcolor: "action.hover" }}
                    />
                </li>
            ))}
        </Box>
    );
}
