import React, { ReactElement, useEffect, useState } from "react";
import { Box, Typography } from "@mui/material";
import { useT } from "../../i18n/useT";
import { Markdown } from "../../markdown";
import { PageText } from "./cmsText";

interface ContentPageProps {
    /** Key prefix in `new/ContentPages`: `<name>.title` and `<name>.text` are the fallback. */
    name: "microbialCounts" | "antimicrobial";
    load: (language: string) => Promise<PageText | undefined>;
}

/**
 * A page that is one CMS text: title, then the Markdown. The text is the CMS's
 * (in the active language); when the CMS has none, the page's own fallback.
 */
export function ContentPage({ name, load }: ContentPageProps): ReactElement {
    const { t, language } = useT("new/ContentPages");
    const [loaded, setLoaded] = useState<{
        language: string;
        text: PageText | undefined;
    }>();

    useEffect(() => {
        let active = true;
        load(language)
            .then((text) => {
                if (active) setLoaded({ language, text });
                return undefined;
            })
            .catch(() => {
                if (active) setLoaded({ language, text: undefined });
            });
        return () => {
            active = false;
        };
    }, [load, language]);

    const settled = loaded?.language === language;
    const cms = settled ? loaded?.text : undefined;
    const title = cms?.title || t(`${name}.title`);

    return (
        <Box
            sx={{
                px: { xs: 2, md: "5vw" },
                py: { xs: 3, md: 5 },
                maxWidth: 960,
                mx: "auto",
            }}
        >
            <Typography component="h1" variant="h1" gutterBottom>
                {title}
            </Typography>
            {!settled ? (
                <Typography role="status" color="text.secondary">
                    {t("loading")}
                </Typography>
            ) : (
                <Markdown>{cms ? cms.description : t(`${name}.text`)}</Markdown>
            )}
        </Box>
    );
}
