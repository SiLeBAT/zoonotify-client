import React, { ReactElement } from "react";
import { Box, Card, CardContent, Typography } from "@mui/material";
import { useT } from "../../i18n/useT";
import { Markdown } from "../../markdown";
import { fetchExternalLinks, groupExternalLinks } from "./cmsLinks";
import { PageColumn } from "./PageColumn";
import { useLoaded } from "./useLoaded";

/**
 * External links: the CMS's link lists as one card per category (one column on
 * phones, two from the tablet width up). The links are the Markdown
 * component's, so each opens a new tab and says so.
 */
export function ExternalLinks(): ReactElement {
    const { t, language } = useT("new/LinkPages");
    const { settled, value } = useLoaded(fetchExternalLinks, language);
    const groups = value ? groupExternalLinks(value) : [];

    return (
        <PageColumn>
            <Typography component="h1" variant="h1" gutterBottom>
                {t("links.title")}
            </Typography>
            <Typography sx={{ mb: 3 }}>{t("links.intro")}</Typography>
            {!settled ? (
                <Typography role="status" color="text.secondary">
                    {t("loading")}
                </Typography>
            ) : groups.length === 0 ? (
                <Typography role="alert">{t("links.unavailable")}</Typography>
            ) : (
                <Box
                    sx={{
                        display: "grid",
                        gap: 2,
                        gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
                        alignItems: "start",
                    }}
                >
                    {groups.map((group) => (
                        <Card
                            key={group.category}
                            component="section"
                            variant="outlined"
                            aria-labelledby={`links-${group.category}`}
                        >
                            <CardContent>
                                <Typography
                                    component="h2"
                                    variant="h3"
                                    id={`links-${group.category}`}
                                    gutterBottom
                                >
                                    {t(`links.category.${group.category}`)}
                                </Typography>
                                <Markdown headingStart={3}>
                                    {group.content}
                                </Markdown>
                            </CardContent>
                        </Card>
                    ))}
                </Box>
            )}
        </PageColumn>
    );
}
