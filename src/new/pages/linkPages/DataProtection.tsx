import React, { ReactElement } from "react";
import { Typography } from "@mui/material";
import { useT } from "../../i18n/useT";
import { Markdown } from "../../markdown";
import { fetchDataProtection } from "./cmsLinks";
import { PageColumn } from "./PageColumn";
import { useLoaded } from "./useLoaded";

/** Data protection: the CMS declaration through the shared Markdown, or an error text. */
export function DataProtection(): ReactElement {
    const { t, language } = useT("new/LinkPages");
    const { settled, value } = useLoaded(fetchDataProtection, language);

    return (
        <PageColumn>
            <Typography component="h1" variant="h1" gutterBottom>
                {t("dataProtection.title")}
            </Typography>
            {!settled ? (
                <Typography role="status" color="text.secondary">
                    {t("loading")}
                </Typography>
            ) : !value ? (
                <Typography role="alert">
                    {t("dataProtection.unavailable")}
                </Typography>
            ) : (
                <>
                    {value.subheading !== "" && (
                        <Typography sx={{ mb: 2 }}>
                            {value.subheading}
                        </Typography>
                    )}
                    <Markdown>{value.content}</Markdown>
                </>
            )}
        </PageColumn>
    );
}
