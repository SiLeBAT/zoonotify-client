import React, { ReactElement } from "react";
import { Box, Link, Tooltip } from "@mui/material";
import {
    API_DOCUMENTATION_URL,
    API_REFERENCE_LINKED,
    pageRoute,
} from "../../app/shared/infrastructure/router/routes";
import { BUILD_INFO } from "../../app/shared/infrastructure/buildInfo";
import { useT } from "../i18n/useT";
import { useSupportEmail } from "../shell/supportEmail";
import {
    formatLastUpdate,
    versionSources,
    VersionSource,
} from "../shell/versionText";
import { tokens } from "../theme/theme";

const BFR_URL = "https://www.bfr.bund.de";
const FOODRISK_URL = "https://foodrisklabs.bfr.bund.de/foodrisk-labs/";

const visuallyHidden = {
    position: "absolute",
    width: "1px",
    height: "1px",
    overflow: "hidden",
    clip: "rect(0 0 0 0)",
    whiteSpace: "nowrap",
} as const;

/**
 * The footer: in the page flow (never fixed), a row on wide screens and a
 * stack on phones. Software date with the versions on hover and focus, the
 * outside links, the pages that exist, and "Submit a problem".
 */
export function Footer(): ReactElement {
    const { t, language } = useT("new/Layout");
    // Settling re-renders, so the CMS versions it stored in the session show.
    const { settled, email } = useSupportEmail();
    const lastUpdate = formatLastUpdate(BUILD_INFO.lastChange);
    const sources = versionSources({
        clientCommit: BUILD_INFO.commitHash,
        clientVersion: BUILD_INFO.version,
        serverCommit: window.sessionStorage.getItem("cms-commit"),
        serverVersion: window.sessionStorage.getItem("cms-version"),
    });
    const describe = (label: string, source: VersionSource | null): string =>
        `${label}: ${
            source
                ? `${t(`footer.${source.kind}`)} ${source.value}`
                : t("footer.unknown")
        }`;
    // Until the new pages exist (#2046) these two lead to the current frontend.
    const current = (path: string): string => `${path}?lang=${language}`;

    const newTab = (label: string): ReactElement => (
        <>
            {label}
            <Box component="span" sx={visuallyHidden}>
                {` (${t("footer.newTab")})`}
            </Box>
        </>
    );

    return (
        <Box
            component="footer"
            aria-label={t("footer.label")}
            sx={{
                borderTop: 1,
                borderColor: "divider",
                bgcolor: tokens.panel,
                px: { xs: 2, md: "5vw" },
                py: 2.5,
                fontSize: 13,
                display: "flex",
                flexWrap: "wrap",
                alignItems: { sm: "center" },
                flexDirection: { xs: "column", sm: "row" },
                gap: { xs: 1.5, sm: "8px 22px" },
            }}
        >
            {lastUpdate && (
                <Tooltip
                    arrow
                    describeChild
                    title={
                        <>
                            <Box>
                                {describe(t("footer.client"), sources.client)}
                            </Box>
                            <Box>
                                {describe(t("footer.server"), sources.server)}
                            </Box>
                        </>
                    }
                >
                    <Box
                        component="span"
                        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                        tabIndex={0}
                        sx={{ color: "text.secondary" }}
                    >
                        {`${t("footer.lastUpdate")} ${lastUpdate}`}
                    </Box>
                </Tooltip>
            )}
            <Link
                href={BFR_URL}
                target="_blank"
                rel="noopener noreferrer"
                color="text.secondary"
            >
                {newTab(t("footer.bfr"))}
            </Link>
            <Link
                href={FOODRISK_URL}
                target="_blank"
                rel="noopener noreferrer"
                color="text.secondary"
            >
                {newTab(t("footer.foodrisk"))}
            </Link>
            {API_REFERENCE_LINKED && (
                <Link href={API_DOCUMENTATION_URL} color="text.secondary">
                    {t("footer.api")}
                </Link>
            )}
            <Link href={current(pageRoute.linkPagePath)} color="text.secondary">
                {t("footer.links")}
            </Link>
            <Link href={current(pageRoute.dpdPagePath)} color="text.secondary">
                {t("footer.dataProtection")}
            </Link>
            {settled &&
                (email ? (
                    <Link
                        href={`mailto:${email}?subject=ZooNotify-Problem`}
                        color="text.secondary"
                    >
                        {t("footer.submitProblem")}
                    </Link>
                ) : (
                    <Box component="span" sx={{ color: "#555" }}>
                        <Link
                            component="button"
                            type="button"
                            aria-disabled="true"
                            aria-describedby="zn-support-unavailable"
                            onClick={(event) => event.preventDefault()}
                            sx={{ color: "#555", cursor: "not-allowed" }}
                            underline="none"
                        >
                            {t("footer.submitProblem")}
                        </Link>
                        <Box
                            component="span"
                            id="zn-support-unavailable"
                            sx={{ ml: 1 }}
                        >
                            {t("footer.supportUnavailable")}
                        </Box>
                    </Box>
                ))}
        </Box>
    );
}
