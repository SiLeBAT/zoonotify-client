import React, { ReactElement } from "react";
import { Box, Chip, Typography } from "@mui/material";
import { FilterInfo } from "../help/FilterInfo";
import { OrganismOption } from "../model";

interface OrganismChipsProps {
    options: OrganismOption[];
    selected: string | undefined;
    heading: string;
    labelledBy: string;
    onSelect: (en: string) => void;
}

/** One organism, always set: a chip per organism that the data has. */
export function OrganismChips({
    options,
    selected,
    heading,
    labelledBy,
    onSelect,
}: OrganismChipsProps): ReactElement {
    return (
        <Box>
            <FilterInfo
                subject="microorganism"
                name={heading}
                id={`${labelledBy}-info`}
            >
                <Typography component="h2" variant="subtitle2" id={labelledBy}>
                    {heading}
                </Typography>
            </FilterInfo>
            <Box
                role="group"
                aria-labelledby={labelledBy}
                sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mt: 0.5 }}
            >
                {options.map((option) => {
                    const on = option.en === selected;
                    return (
                        <Chip
                            key={option.documentId}
                            component="button"
                            type="button"
                            label={option.label}
                            aria-pressed={on}
                            color={on ? "primary" : "default"}
                            variant={on ? "filled" : "outlined"}
                            onClick={() => onSelect(option.en)}
                        />
                    );
                })}
            </Box>
        </Box>
    );
}
