import { assetUrl } from "../../shared/infrastructure/basePath";
import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { PageLayoutComponent } from "../../shared/components/layout/PageLayoutComponent";
import { useLocation } from "react-router-dom";
import {
    Typography,
    Dialog,
    DialogTitle,
    DialogActions,
    Button,
    Tooltip,
    IconButton,
} from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { TrendDetails } from "./TrendDetails";
import i18next from "i18next";
import { SubstanceDetail } from "./SubstanceDetail";
import { MultiResistanceDetail } from "./MultiResistanceDetail";
import LZString from "lz-string";
import { useAmrPageTooltips } from "./amrPageUseCase";
import { useDataUpdateDate } from "../../hooks/useDataUpdateDate";
import { AMR_ORGANISMS, AMR_ORGANISMS_WITHOUT_DATA } from "./amrOrganisms";

type AmrView = "main" | "trend" | "substance" | "multi";

const AMR_VIEWS: AmrView[] = ["main", "trend", "substance", "multi"];

// ---- Helpers for compressed state in URL (?s=...) ----
function decodeCompressedState(
    sParam: string | null
): null | { m?: string; v?: AmrView; l?: string } {
    if (!sParam) return null;
    try {
        const json = LZString.decompressFromEncodedURIComponent(sParam);
        if (!json) return null;
        return JSON.parse(json) as {
            m?: string;
            v?: AmrView;
            l?: string;
        };
    } catch {
        return null;
    }
}

const italicWords: string[] = [
    "Salmonella",
    "coli",
    "jejuni",
    "faecalis",
    "faecium",
    "E.",
    "C.",
    "Enterococcus",
    "Campylobacter",
];

interface WordObject {
    text: string;
    italic: boolean;
}

const formatMicroorganismNameArray = (
    microName: string | null | undefined
): WordObject[] => {
    if (!microName) return [];
    const words = microName
        .split(/([-\s])/)
        .filter((part: string) => part.length > 0);

    return words.map((word: string) => {
        if (word.trim() === "" || word === "-") {
            return { text: word, italic: false };
        }
        const italic = italicWords.some((italicWord: string) =>
            word.toLowerCase().includes(italicWord.toLowerCase())
        );
        return { text: word, italic };
    });
};

export interface FormattedMicroorganismNameProps {
    microName: string | null | undefined;
    isBreadcrumb?: boolean;
    fontSize?: string | number;
    fontWeight?: "normal" | "bold" | number;
}

export const FormattedMicroorganismName: React.FC<
    FormattedMicroorganismNameProps
> = ({ microName, isBreadcrumb = false, fontWeight, fontSize }) => {
    const words = formatMicroorganismNameArray(microName);

    return (
        <Typography
            component="span"
            variant="inherit"
            style={{
                fontWeight: fontWeight ?? (isBreadcrumb ? "normal" : "bold"),
                ...(fontSize ? { fontSize } : {}),
            }}
        >
            {words.map((wordObj: WordObject, index: number) => (
                <React.Fragment key={index}>
                    {wordObj.italic ? (
                        <i
                            style={{
                                fontStyle: "italic",
                                fontSize: "inherit",
                                fontWeight: "inherit",
                            }}
                        >
                            {wordObj.text}
                        </i>
                    ) : (
                        wordObj.text
                    )}{" "}
                </React.Fragment>
            ))}
        </Typography>
    );
};

// ---- URL sync helpers ----
function updateUrl(selectedOrg: string, view: AmrView): void {
    const params = new URLSearchParams(window.location.search);
    const hasCompressed = params.get("s");

    // In a bar-graph view with an 's' state, that graph's detail owns the URL
    if ((view === "substance" || view === "multi") && hasCompressed) return;

    // Otherwise use simple params and remove 's'
    params.delete("s");
    params.set("microorganism", selectedOrg);
    params.set("view", view);
    params.set("lang", i18next.language);
    window.history.replaceState(null, "", `?${params.toString()}`);
}

/**
 * Organisms without data have no charts to show, so any chart view requested
 * via a deep link collapses back to the main view.
 */
function resolveView(selectedOrg: string, view: AmrView): AmrView {
    return AMR_ORGANISMS_WITHOUT_DATA.has(selectedOrg) ? "main" : view;
}

function readStateFromUrl(): {
    selectedOrg: string;
    view: AmrView;
} {
    const params = new URLSearchParams(window.location.search);

    // Prefer compressed deep link (?s=...)
    const decoded = decodeCompressedState(params.get("s"));
    if (decoded) {
        const orgFromS =
            decoded.m && AMR_ORGANISMS.includes(decoded.m)
                ? decoded.m
                : AMR_ORGANISMS[0];
        const viewFromS: AmrView =
            decoded.v && AMR_VIEWS.includes(decoded.v)
                ? decoded.v
                : "substance";
        return {
            selectedOrg: orgFromS,
            view: resolveView(orgFromS, viewFromS),
        };
    }

    // Legacy simple params
    const orgParam = params.get("microorganism");
    const selectedOrg =
        typeof orgParam === "string" && AMR_ORGANISMS.includes(orgParam)
            ? orgParam
            : AMR_ORGANISMS[0];
    const view = (params.get("view") as AmrView) || "main";
    return { selectedOrg, view: resolveView(selectedOrg, view) };
}

// ---- Breadcrumb ----
function Breadcrumb({
    t,
    selectedOrg,
    view,
    handleShowMain,
    dataUpdateDate,
}: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    t: any;
    selectedOrg: string;
    view: AmrView;
    handleShowMain: () => void;
    dataUpdateDate: string | null;
}): JSX.Element {
    return (
        <>
            <div className="abx-breadcrumb">
                <button
                    type="button"
                    className="abx-breadcrumb-link"
                    onClick={handleShowMain}
                >
                    {t("AntibioticResistance")}
                </button>
                {" / "}
                <button
                    type="button"
                    className="abx-breadcrumb-link"
                    onClick={handleShowMain}
                >
                    <FormattedMicroorganismName
                        microName={selectedOrg}
                        isBreadcrumb
                    />
                </button>
                {view === "trend" && <> / {t("Trend")}</>}
                {view === "substance" && <> / {t("Substans")}</>}
                {view === "multi" && <> / {t("Multi_Breadcrumb")}</>}
            </div>
            {dataUpdateDate && (
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                        px: "1rem",
                        py: "0.25rem",
                        ...((view === "trend" || view === "substance") && {
                            my: "12px",
                        }),
                    }}
                >
                    {t("DataStatus")}: {dataUpdateDate}
                </Typography>
            )}
        </>
    );
}

// ---- Main page component ----
export function AntibioticResistancePageComponent(): JSX.Element {
    const { t } = useTranslation(["Antibiotic"]);
    const routerLocation = useLocation();

    const [state, setState] = useState<{
        selectedOrg: string;
        view: AmrView;
    }>(() => readStateFromUrl());
    const { selectedOrg, view } = state;

    const [comingSoonOpen, setComingSoonOpen] = useState(false);

    const { trendTooltip, substanceTooltip, multiTooltip } =
        useAmrPageTooltips();
    const dataUpdateDate = useDataUpdateDate();

    // On mount: sync state from URL (deep link support)
    useEffect(() => {
        setState(readStateFromUrl());
    }, []);

    // Re-sync state whenever the router's query string changes
    useEffect(() => {
        const parsed = readStateFromUrl();
        setState((prev) =>
            prev.selectedOrg !== parsed.selectedOrg || prev.view !== parsed.view
                ? parsed
                : prev
        );
    }, [routerLocation.search]);

    // Single URL-writer effect (depends also on language)
    useEffect(() => {
        updateUrl(selectedOrg, view);
    }, [selectedOrg, view, i18next.language]);

    // Scroll to top when landing on main view
    useEffect(() => {
        if (view === "main") {
            window.scrollTo({ top: 0, behavior: "smooth" });
        }
    }, [view]);

    // Handlers
    const handleOrgSelect = (org: string): void => {
        setState({ selectedOrg: org, view: "main" });
        if (AMR_ORGANISMS_WITHOUT_DATA.has(org)) setComingSoonOpen(true);
    };

    const handleTrendClick = (): void => {
        setState((prev) => ({ ...prev, view: "trend" }));
    };

    const handleSubstanceClick = (): void => {
        setState((prev) => ({ ...prev, view: "substance" }));
    };

    const handleMultiClick = (): void => {
        setState((prev) => ({ ...prev, view: "multi" }));
    };

    const handleShowMain = (): void => {
        setState((prev) => ({ ...prev, view: "main" }));
    };

    const handleCloseComingSoon = (): void => setComingSoonOpen(false);

    return (
        <>
            <style>{`
        .abx-page {
          display: flex;
          min-height: 120vh;
        }

        .abx-sidebar {
          width: 450px;
          padding: 2rem;
          background: #fff;
          box-sizing: border-box;

          /* IMPORTANT: keep sidebar below breadcrumb layer */
          position: relative;
          z-index: 1;
        }

        .abx-nav {
          list-style: none;
          margin: 0;
          padding: 0;
        }

        .abx-nav-item {
          position: relative;
          clip-path: polygon(
            0 0,
            calc(100% - 40px) 0,
            100% 50%,
            calc(100% - 40px) 100%,
            0 100%
          );
          background: #003663;
          color: #fff;
          font-size: 1.3rem;
          font-weight: bold;
          padding: 1.5rem 2rem 1.5rem 3rem;
          margin-bottom: 1.25rem;
          cursor: pointer;
          display: block;
          width: 100%;
          border: 0;
          text-align: left;
          font-family: inherit;
        }

        /* clip-path cuts off an outer outline, so draw the ring inside */
        .abx-nav-item:focus-visible {
          outline: 3px solid #fff;
          outline-offset: -6px;
        }

        .abx-active {
          background: #BFE1F2;
          color: #003663;
        }

        .abx-active:focus-visible {
          outline-color: #003663;
        }

        .abx-content {
          flex: 1;
          padding: 3rem;
          box-sizing: border-box;

          /* IMPORTANT: keep content below breadcrumb layer */
          position: relative;
          z-index: 1;
        }

        /* Breadcrumb: sticky bar, opaque so scrolled content can't bleed through */
        .abx-breadcrumb {
          font-size: 1.4rem;
          color: #003663;
          text-align: center;

          position: sticky;
          top: 0;
          /* above the sidebar and content (1), below MUI's app bar and
             snackbar, so error messages stay visible (issue 1976) */
          z-index: 2;

          /* Opaque background masks content scrolling underneath */
          background: #fff;
          padding: 1rem 0 0.75rem;
          margin-bottom: 0.5rem;
          pointer-events: auto;
        }

        .abx-breadcrumb-link {
          background: none;
          border: 0;
          padding: 0;
          font: inherit;
          color: inherit;
          text-decoration: underline;
          cursor: pointer;
        }

        .abx-breadcrumb-link:focus-visible {
          outline: 3px solid #003663;
          outline-offset: 2px;
        }

        .image-box {
          position: relative;
          box-shadow: 0 9px 56px rgba(48,56,96,0.20), 0 5px 20px rgba(40,40,60,0.19);
          padding: 0.4rem;
          display: inline-block;
          margin-right: 1.2rem;
          margin-bottom: 1.2rem;
          box-sizing: border-box;
          border-radius: 20px;
          background: #fff;
          transition: transform 0.18s, box-shadow 0.18s;
        }

        .image-box-info {
          position: absolute;
          top: 8px;
          right: 8px;
          z-index: 2;
          color: #003663;
          background: rgba(255,255,255,0.85);
        }
        .image-box-info:hover {
          background: rgba(255,255,255,1);
        }

        .image-box-link {
          display: block;
          width: 100%;
          background: none;
          border: 0;
          padding: 0;
          font: inherit;
          cursor: pointer;
          border-radius: 20px;
        }

        .image-box-link:focus-visible {
          outline: 3px solid #003663;
          outline-offset: 4px;
        }

        .image-box:hover {
          transform: scale(1.04);
          box-shadow: 0 10px 75px rgba(48,56,96,0.32), 0 8px 30px rgba(40,40,60,0.19);
        }

        .image-box img {
          width: 350px;
          height: 250px;
          object-fit: contain;
          display: block;
          border-radius: 25px;
          margin: 0 auto;
        }

        .image-box.bottom {
          display: block;
          margin-top: 2rem;
          width: 365px;
          max-width: 90vw;
          margin-right: 0;
          margin-left: 0;
        }

        .image-label {
          font-size: 1.2rem;
          color: #003663;
          margin-top: 0.6rem;
          margin-bottom: 0.2rem;
          text-align: center;
          width: 100%;
          display: block;
        }

        /* Mobile layout */
        @media (max-width: 900px) {
          .abx-page {
            flex-direction: column;
          }

          .abx-sidebar {
            width: 100%;
            padding: 1.25rem;
          }

          .abx-content {
            padding: 1.25rem;
          }

          .abx-breadcrumb {
            top: 0;
            font-size: 1.15rem;
          }
        }
      `}</style>

            <PageLayoutComponent>
                {view === "trend" ? (
                    <TrendDetails
                        microorganism={selectedOrg}
                        breadcrumb={
                            <Breadcrumb
                                t={t}
                                selectedOrg={selectedOrg}
                                view={view}
                                handleShowMain={handleShowMain}
                                dataUpdateDate={dataUpdateDate}
                            />
                        }
                    />
                ) : view === "substance" ? (
                    <SubstanceDetail
                        microorganism={selectedOrg}
                        onShowMain={handleShowMain}
                        breadcrumb={
                            <Breadcrumb
                                t={t}
                                selectedOrg={selectedOrg}
                                view={view}
                                handleShowMain={handleShowMain}
                                dataUpdateDate={dataUpdateDate}
                            />
                        }
                    />
                ) : view === "multi" ? (
                    <MultiResistanceDetail
                        microorganism={selectedOrg}
                        breadcrumb={
                            <Breadcrumb
                                t={t}
                                selectedOrg={selectedOrg}
                                view={view}
                                handleShowMain={handleShowMain}
                                dataUpdateDate={dataUpdateDate}
                            />
                        }
                    />
                ) : (
                    <>
                        <Breadcrumb
                            t={t}
                            selectedOrg={selectedOrg}
                            view={view}
                            handleShowMain={handleShowMain}
                            dataUpdateDate={dataUpdateDate}
                        />
                        <div className="abx-page">
                            <aside className="abx-sidebar">
                                <ul className="abx-nav">
                                    {AMR_ORGANISMS.map((org) => (
                                        <li key={org}>
                                            <button
                                                type="button"
                                                className={`abx-nav-item${
                                                    org === selectedOrg
                                                        ? " abx-active"
                                                        : ""
                                                }`}
                                                aria-current={
                                                    org === selectedOrg ||
                                                    undefined
                                                }
                                                onClick={() =>
                                                    handleOrgSelect(org)
                                                }
                                            >
                                                <FormattedMicroorganismName
                                                    microName={org}
                                                    fontWeight="bold"
                                                    fontSize="1.3rem"
                                                />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </aside>

                            <section className="abx-content">
                                {!AMR_ORGANISMS_WITHOUT_DATA.has(
                                    selectedOrg
                                ) && (
                                    <>
                                        <div className="image-box">
                                            {trendTooltip && (
                                                <Tooltip
                                                    title={trendTooltip}
                                                    placement="top"
                                                    arrow
                                                >
                                                    <IconButton
                                                        className="image-box-info"
                                                        size="small"
                                                        aria-label={t(
                                                            "MoreInfoOnTrend"
                                                        )}
                                                        onClick={(e): void =>
                                                            e.stopPropagation()
                                                        }
                                                    >
                                                        <InfoOutlinedIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            )}
                                            <button
                                                type="button"
                                                className="image-box-link"
                                                onClick={handleTrendClick}
                                            >
                                                <span className="image-label">
                                                    {t("Trend")}
                                                </span>
                                                <img
                                                    src={assetUrl("trend.png")}
                                                    alt=""
                                                />
                                            </button>
                                        </div>

                                        <div className="image-box">
                                            {substanceTooltip && (
                                                <Tooltip
                                                    title={substanceTooltip}
                                                    placement="top"
                                                    arrow
                                                >
                                                    <IconButton
                                                        className="image-box-info"
                                                        size="small"
                                                        aria-label={t(
                                                            "MoreInfoOnSubstance"
                                                        )}
                                                        onClick={(e): void =>
                                                            e.stopPropagation()
                                                        }
                                                    >
                                                        <InfoOutlinedIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            )}
                                            <button
                                                type="button"
                                                className="image-box-link"
                                                onClick={handleSubstanceClick}
                                            >
                                                <span className="image-label">
                                                    {t("Substans")}
                                                </span>
                                                <img
                                                    src={assetUrl(
                                                        "substans.png"
                                                    )}
                                                    alt=""
                                                />
                                            </button>
                                        </div>

                                        <div className="image-box bottom">
                                            {multiTooltip && (
                                                <Tooltip
                                                    title={multiTooltip}
                                                    placement="top"
                                                    arrow
                                                >
                                                    <IconButton
                                                        className="image-box-info"
                                                        size="small"
                                                        aria-label={t(
                                                            "MoreInfoOnMulti"
                                                        )}
                                                        onClick={(e): void =>
                                                            e.stopPropagation()
                                                        }
                                                    >
                                                        <InfoOutlinedIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            )}
                                            <button
                                                type="button"
                                                className="image-box-link"
                                                onClick={handleMultiClick}
                                            >
                                                <span className="image-label">
                                                    {t("Multi")}
                                                </span>
                                                <img
                                                    src={assetUrl("multi.png")}
                                                    alt=""
                                                />
                                            </button>
                                        </div>
                                    </>
                                )}
                            </section>
                        </div>
                    </>
                )}

                <Dialog open={comingSoonOpen} onClose={handleCloseComingSoon}>
                    <DialogTitle>{t("ComingSoon")}</DialogTitle>
                    <DialogActions sx={{ justifyContent: "center" }}>
                        <Button onClick={handleCloseComingSoon} autoFocus>
                            OK
                        </Button>
                    </DialogActions>
                </Dialog>
            </PageLayoutComponent>
        </>
    );
}
