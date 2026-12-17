import React, { ReactElement, useId, useRef, useState } from "react";
import { Box, Button, Chip, Link, TextField, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import {
    DataIndex,
    FoundLink,
    Lang,
    LinkFinder,
    LinkFinderResult,
    titleKeyOf,
} from "../../app/link_finder";
import { useT } from "../i18n/useT";
import { LinkTarget, resolveLinkTarget } from "./linkTarget";

type State =
    | { kind: "idle" }
    | { kind: "searching" }
    | { kind: "unavailable" }
    | ({ kind: "done"; searched: string } & LinkFinderResult);

export interface LinkFinderSearchProps {
    finder: LinkFinder;
    index: DataIndex;
    /** Example searches: a click puts the text in the box and runs it. */
    examples?: readonly string[];
    resolve?: (url: string) => LinkTarget;
}

const toLang = (language: string): Lang =>
    language.toLowerCase().startsWith("en") ? "en" : "de";

const onHero = {
    color: "#d6e6f2",
} as const;

/**
 * The Link Finder search of the home page: a plain-language search answered with up to three links
 * into the explorer. The search text stays in this component's state: it is never put in a URL,
 * logged or sent anywhere. Terms: docs/context/link-finder.md.
 */
export function LinkFinderSearch({
    finder,
    index,
    examples = [],
    resolve = resolveLinkTarget,
}: LinkFinderSearchProps): ReactElement {
    const { t, language } = useT("new/LinkFinder");
    const { t: home } = useT("new/Home");
    const [text, setText] = useState("");
    const [state, setState] = useState<State>({ kind: "idle" });
    const latest = useRef(0);
    const hintId = useId();

    async function run(searched: string, organism?: string): Promise<void> {
        if (!searched.trim()) return;
        latest.current += 1;
        const mine = latest.current;
        setState({ kind: "searching" });
        try {
            const result = await finder.find(
                searched,
                toLang(language),
                index,
                organism
            );
            if (mine === latest.current)
                setState({ kind: "done", searched, ...result });
        } catch {
            if (mine === latest.current) setState({ kind: "unavailable" });
        }
    }

    const choices = state.kind === "done" ? state.chooseOrganism ?? [] : [];
    let status = "";
    if (state.kind === "searching") status = t("Searching");
    else if (state.kind === "unavailable") status = t("Unavailable");
    else if (state.kind === "done")
        status = choices.length
            ? t("ChooseOrganism")
            : state.links.length
            ? t("Found", { count: state.links.length })
            : state.noResistanceData
            ? t("NoResistanceData")
            : t("NoLinks");

    return (
        <Box component="section" aria-label={t("Heading")}>
            <Box
                component="form"
                role="search"
                onSubmit={(e: React.FormEvent) => {
                    e.preventDefault();
                    void run(text);
                }}
                sx={{ display: "flex", gap: 1, alignItems: "stretch" }}
            >
                <TextField
                    type="search"
                    hiddenLabel
                    placeholder={t("Placeholder")}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    autoComplete="off"
                    inputProps={{
                        "aria-label": t("SearchLabel"),
                        "aria-describedby": hintId,
                    }}
                    sx={{
                        flex: 1,
                        minWidth: 0,
                        bgcolor: "background.paper",
                        borderRadius: 1,
                    }}
                />
                <Button
                    type="submit"
                    variant="outlined"
                    sx={{
                        px: 3,
                        color: "#fff",
                        borderColor: "#fff",
                        "&:hover": {
                            borderColor: "#fff",
                            bgcolor: "#ffffff1f",
                        },
                    }}
                >
                    {t("SearchButton")}
                </Button>
            </Box>
            <Typography
                id={hintId}
                variant="body2"
                sx={{ mt: 0.75, ...onHero }}
            >
                {t("ScopeHint")}
            </Typography>
            {examples.length > 0 && (
                <Box
                    component="ul"
                    aria-label={home("examples.label")}
                    sx={{
                        listStyle: "none",
                        p: 0,
                        m: 0,
                        mt: 1.5,
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 0.75,
                    }}
                >
                    {examples.map((example) => (
                        <li key={example}>
                            <Chip
                                component="button"
                                type="button"
                                clickable
                                label={example}
                                onClick={() => {
                                    setText(example);
                                    void run(example);
                                }}
                                sx={{
                                    color: "#fff",
                                    bgcolor: "#ffffff1a",
                                    border: "1px solid #ffffff4d",
                                    "&:hover": { bgcolor: "#ffffff33" },
                                }}
                            />
                        </li>
                    ))}
                </Box>
            )}
            <Box role="status" aria-live="polite" sx={{ mt: 1.5, ...onHero }}>
                {status && <Typography variant="body2">{status}</Typography>}
                {state.kind === "done" && state.unmatched.length > 0 && (
                    <Typography variant="body2">
                        {t("Unmatched", { words: state.unmatched.join(", ") })}
                    </Typography>
                )}
            </Box>
            {state.kind === "done" && choices.length > 0 && (
                <Box
                    role="group"
                    aria-label={t("ChooseOrganism")}
                    sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1 }}
                >
                    {choices.map((choice) => (
                        <Button
                            key={choice.organism}
                            variant="outlined"
                            size="small"
                            onClick={() =>
                                void run(state.searched, choice.organism)
                            }
                            sx={{
                                color: "#fff",
                                borderColor: "#ffffff80",
                                "&:hover": { borderColor: "#fff" },
                            }}
                        >
                            {choice.label}
                        </Button>
                    ))}
                </Box>
            )}
            {state.kind === "done" && state.links.length > 0 && (
                <Box
                    component="ul"
                    sx={{
                        listStyle: "none",
                        p: 0,
                        m: 0,
                        mt: 1,
                        display: "grid",
                        gap: 1,
                    }}
                >
                    {state.links.map((link) => (
                        <li key={link.url}>
                            <ResultLink
                                link={link}
                                target={resolve(link.url)}
                            />
                        </li>
                    ))}
                </Box>
            )}
        </Box>
    );
}

function ResultLink({
    link,
    target,
}: {
    link: FoundLink;
    target: LinkTarget;
}): ReactElement {
    const { t } = useT("new/LinkFinder");
    const sx = {
        display: "block",
        p: 1.5,
        bgcolor: "background.paper",
        color: "text.primary",
        borderRadius: 1,
        overflowWrap: "anywhere",
        "&:hover": { boxShadow: "0 0 0 3px #bad8e9" },
    } as const;
    const body = (
        <>
            <Typography component="span" fontWeight="bold" color="primary">
                {t(titleKeyOf(link))}
            </Typography>
            {link.closest && (
                <Typography
                    component="span"
                    variant="body2"
                    sx={{ ml: 1, fontStyle: "italic" }}
                >
                    {t("Closest")}
                </Typography>
            )}
            {link.dropped.length > 0 && (
                <Typography
                    component="span"
                    variant="body2"
                    color="text.secondary"
                    sx={{ display: "block", mt: 0.5, fontStyle: "italic" }}
                >
                    {t("Without", {
                        values: link.dropped.map((d) => d.text).join(", "),
                    })}
                </Typography>
            )}
            <Box
                component="span"
                sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 0.5 }}
            >
                {link.labels.map((label) => (
                    <Chip
                        key={`${label.dim}:${label.text}`}
                        component="span"
                        size="small"
                        label={label.text}
                        sx={{
                            maxWidth: "100%",
                            height: "auto",
                            cursor: "inherit",
                            "& .MuiChip-label": { whiteSpace: "normal" },
                        }}
                    />
                ))}
            </Box>
        </>
    );
    return target.kind === "router" ? (
        <Link component={RouterLink} to={target.to} underline="none" sx={sx}>
            {body}
        </Link>
    ) : (
        <Link href={target.href} underline="none" sx={sx}>
            {body}
        </Link>
    );
}
