import React, { ReactElement, useEffect, useState } from "react";
import { Box, Link, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { useT } from "../i18n/useT";
import { buildExplorerUrl, parseExplorerUrl } from "../explorer/urlState";
import { loadExampleCount } from "./exampleCount";
import { EXAMPLES, Example, splitUrl, STAGES } from "./examples";

/** `undefined`: still asking; a number: the answer; `null`: the query failed. */
type Count = number | undefined | null;

export interface ExampleBandProps {
    /** For tests; the page reads the CMS. */
    load?: (url: string) => Promise<number>;
}

const CHEVRON = 18;

/**
 * "Entlang der Lebensmittelkette": ready-made explorer links in three stages, each with its number
 * of data points. A count of 0 hides the example (and a stage without examples), a failed query
 * shows it without a number, and a link works before its number arrives.
 */
export function ExampleBand({
    load = loadExampleCount,
}: ExampleBandProps): ReactElement {
    const { t } = useT("new/Home");
    const [counts, setCounts] = useState<Record<string, Count>>({});
    useEffect(() => {
        let alive = true;
        EXAMPLES.forEach((example) => {
            const done = (count: Count): void => {
                if (alive)
                    setCounts((old) => ({ ...old, [example.id]: count }));
            };
            load(example.url)
                .then(done, () => done(null))
                .catch(() => undefined);
        });
        return () => {
            alive = false;
        };
    }, [load]);

    const shown = (example: Example): boolean => counts[example.id] !== 0;
    return (
        <Box
            sx={{
                display: "grid",
                gridTemplateColumns: {
                    xs: "minmax(0, 1fr)",
                    md: "repeat(3, minmax(0, 1fr))",
                },
                gap: { xs: 1, md: 0 },
            }}
        >
            {STAGES.map((stage, index) => {
                const items = EXAMPLES.filter(
                    (e) => e.stage === stage && shown(e)
                );
                if (items.length === 0) return null;
                return (
                    <Box
                        key={stage}
                        component="section"
                        aria-labelledby={`chain-${stage}`}
                        sx={{
                            py: 2,
                            pl: { xs: 2, md: index === 0 ? 2.5 : 4 },
                            pr: { xs: 2, md: 3 },
                            borderRadius: { xs: 1, md: 0 },
                            bgcolor: ["#f3f8fb", "#e8f1f7", "#dceaf3"][index],
                            clipPath: {
                                xs: "none",
                                md: `polygon(0 0, calc(100% - ${CHEVRON}px) 0, 100% 50%, calc(100% - ${CHEVRON}px) 100%, 0 100%${
                                    index === 0 ? "" : `, ${CHEVRON}px 50%`
                                })`,
                            },
                        }}
                    >
                        <Typography
                            id={`chain-${stage}`}
                            component="h3"
                            variant="h6"
                            color="primary"
                            fontWeight="bold"
                            sx={{ mb: 1 }}
                        >
                            {t(`chain.stages.${stage}`)}
                        </Typography>
                        <Box
                            component="ul"
                            sx={{ listStyle: "none", p: 0, m: 0 }}
                        >
                            {items.map((example) => (
                                <ExampleLink
                                    key={example.id}
                                    example={example}
                                    count={counts[example.id]}
                                />
                            ))}
                        </Box>
                    </Box>
                );
            })}
        </Box>
    );
}

function ExampleLink({
    example,
    count,
}: {
    example: Example;
    count: Count;
}): ReactElement {
    const { t, language } = useT("new/Home");
    const { pathname, search } = splitUrl(example.url);
    const { state } = parseExplorerUrl(pathname, search);
    const to = state
        ? (() => {
              const built = buildExplorerUrl({
                  ...state,
                  lang: language.toLowerCase().startsWith("en") ? "en" : "de",
              });
              return { pathname: built.pathname, search: built.search };
          })()
        : { pathname, search };
    return (
        <li>
            <Link
                component={RouterLink}
                to={to}
                underline="hover"
                sx={{
                    display: "block",
                    py: 0.75,
                    borderTop: 1,
                    borderColor: "#c9d7e2",
                    color: "text.primary",
                    "&:hover": { color: "primary.main" },
                }}
            >
                {t(`chain.examples.${example.id}`)}
                {typeof count === "number" && (
                    <Typography
                        component="span"
                        color="text.secondary"
                        sx={{ ml: 0.75, fontSize: "0.9em" }}
                    >
                        ({new Intl.NumberFormat(language).format(count)})
                    </Typography>
                )}
            </Link>
        </li>
    );
}
