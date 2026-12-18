import React, { ReactElement } from "react";
import { Box, Typography } from "@mui/material";
import { useT } from "../i18n/useT";
import { DatasetTiles } from "../home/DatasetTiles";
import { ExampleBand } from "../home/ExampleBand";
import { LinkFinderSearch } from "../home/LinkFinderSearch";
import { NewsStrip } from "../home/NewsStrip";
import { siteFinder, siteIndex } from "../home/siteLinkFinder";

const EXAMPLES = ["1", "2", "3", "4"] as const;
const SIDE = { px: { xs: 2, sm: "5vw" } } as const;

/** The start page: hero with the Link Finder search, the dataset tiles, the news strip. */
export function Home(): ReactElement {
    const { t } = useT("new/Home");
    return (
        <>
            <Box
                component="section"
                aria-labelledby="home-title"
                sx={{
                    ...SIDE,
                    py: { xs: 5, md: 8 },
                    bgcolor: "primary.main",
                    color: "primary.contrastText",
                }}
            >
                <Box sx={{ maxWidth: 980, mx: "auto" }}>
                    <Typography
                        id="home-title"
                        component="h1"
                        sx={{
                            fontSize: "clamp(30px, 4.2vw, 46px)",
                            lineHeight: 1.08,
                            fontWeight: 700,
                            mb: 1.5,
                        }}
                    >
                        {t("hero.title")}
                    </Typography>
                    <Typography
                        sx={{ color: "#d6e6f2", maxWidth: "62ch", mb: 2.5 }}
                    >
                        {t("hero.intro")}
                    </Typography>
                    <LinkFinderSearch
                        finder={siteFinder}
                        index={siteIndex}
                        examples={EXAMPLES.map((n) => t(`examples.${n}`))}
                    />
                </Box>
            </Box>
            <Box
                component="section"
                aria-labelledby="home-chain"
                sx={{ ...SIDE, pt: { xs: 4, md: 6 } }}
            >
                <Box sx={{ maxWidth: 1180, mx: "auto" }}>
                    <Typography
                        id="home-chain"
                        component="h2"
                        variant="h5"
                        color="primary"
                        fontWeight="bold"
                    >
                        {t("chain.title")}
                    </Typography>
                    <Typography color="text.secondary" sx={{ mb: 2.5 }}>
                        {t("chain.lead")}
                    </Typography>
                    <ExampleBand />
                </Box>
            </Box>
            <Box
                component="section"
                aria-labelledby="home-data"
                sx={{ ...SIDE, py: { xs: 4, md: 6 } }}
            >
                <Box sx={{ maxWidth: 1180, mx: "auto" }}>
                    <Typography
                        id="home-data"
                        component="h2"
                        variant="h5"
                        color="primary"
                        fontWeight="bold"
                    >
                        {t("datasets.title")}
                    </Typography>
                    <Typography color="text.secondary" sx={{ mb: 2.5 }}>
                        {t("datasets.lead")}
                    </Typography>
                    <DatasetTiles />
                    <NewsStrip />
                </Box>
            </Box>
        </>
    );
}
