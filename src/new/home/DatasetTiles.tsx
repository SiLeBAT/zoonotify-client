import React, { ReactElement, useEffect, useState } from "react";
import { Box, Link, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { useT } from "../i18n/useT";
import {
    DatasetFacts,
    DATASET_COLLECTIONS,
    TileDataset,
    loadDatasetFacts,
} from "./counts";

const DATASETS = Object.keys(DATASET_COLLECTIONS) as TileDataset[];

export interface DatasetTilesProps {
    /** For tests; the page reads the CMS. */
    load?: (dataset: TileDataset) => Promise<DatasetFacts>;
}

/** Three tiles to the explorer's datasets. A tile works before its numbers arrive; a failed query drops them. */
export function DatasetTiles({
    load = loadDatasetFacts,
}: DatasetTilesProps): ReactElement {
    const [facts, setFacts] = useState<
        Partial<Record<TileDataset, DatasetFacts>>
    >({});
    useEffect(() => {
        let alive = true;
        DATASETS.forEach((dataset) => {
            load(dataset)
                .then(
                    (f) =>
                        alive && setFacts((old) => ({ ...old, [dataset]: f }))
                )
                .catch(() => undefined);
        });
        return () => {
            alive = false;
        };
    }, [load]);

    return (
        <Box
            component="ul"
            sx={{
                listStyle: "none",
                p: 0,
                m: 0,
                display: "grid",
                gap: 2,
                gridTemplateColumns: {
                    xs: "1fr",
                    md: "repeat(3, minmax(0, 1fr))",
                },
            }}
        >
            {DATASETS.map((dataset) => (
                <li key={dataset}>
                    <Tile dataset={dataset} facts={facts[dataset]} />
                </li>
            ))}
        </Box>
    );
}

function Tile({
    dataset,
    facts,
}: {
    dataset: TileDataset;
    facts?: DatasetFacts;
}): ReactElement {
    const { t, language } = useT("new/Home");
    const number = new Intl.NumberFormat(language);
    const hasYears =
        facts?.yearFrom !== undefined && facts.yearTo !== undefined;
    return (
        <Link
            component={RouterLink}
            to={`/explore/${dataset}`}
            underline="none"
            sx={{
                display: "grid",
                gap: 0.5,
                height: "100%",
                p: 2,
                border: 1,
                borderColor: "divider",
                borderRadius: 1,
                bgcolor: "background.paper",
                color: "text.primary",
                "&:hover": {
                    borderColor: "primary.main",
                    boxShadow: "0 0 0 3px #bad8e9",
                },
            }}
        >
            <Typography
                component="span"
                variant="h6"
                color="primary"
                fontWeight="bold"
            >
                {t(`tiles.${dataset}.title`)}
            </Typography>
            <Typography component="span" color="text.secondary">
                {t(`tiles.${dataset}.description`)}
            </Typography>
            {facts?.count !== undefined && (
                <Typography
                    component="span"
                    sx={{
                        fontSize: "1.9rem",
                        fontWeight: 700,
                        lineHeight: 1.1,
                        fontVariantNumeric: "tabular-nums",
                    }}
                >
                    {number.format(facts.count)}
                    <Typography
                        component="span"
                        color="text.secondary"
                        sx={{ ml: 1, fontSize: "0.95rem", fontWeight: 400 }}
                    >
                        {t("tiles.unit", { count: facts.count })}
                    </Typography>
                </Typography>
            )}
            {hasYears && (
                <Typography component="span" color="text.secondary">
                    {t("tiles.years", {
                        from: String(facts?.yearFrom),
                        to: String(facts?.yearTo),
                    })}
                </Typography>
            )}
        </Link>
    );
}
