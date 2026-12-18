import React, { ReactElement, ReactNode, useContext, useMemo } from "react";
import { compiler } from "markdown-to-jsx";
import { Box, Button, Link } from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { Link as RouterLink } from "react-router-dom";
import { ROUTER_BASENAME } from "../../app/shared/infrastructure/basePath";
import { useT } from "../i18n/useT";
import { classifyLink, LinkContext } from "./classifyLink";
import { BuiltPagesContext } from "./builtPagesContext";
import { shiftHeadings } from "./headings";

const visuallyHidden = {
    position: "absolute",
    width: "1px",
    height: "1px",
    overflow: "hidden",
    clip: "rect(0 0 0 0)",
    whiteSpace: "nowrap",
} as const;

export interface MarkdownProps {
    /** CMS Markdown, inline HTML allowed. Empty or missing renders nothing. */
    children: string | null | undefined;
    /** Link rewriting context; tests pass their own. Default: the running app. */
    /** Level of the shallowest heading in the text (default 2: the page owns the h1). */
    headingStart?: number;
    /** Link rewriting context; tests pass their own. Default: the running app. */
    linkContext?: LinkContext;
    /**
     * Opens a "term": an HTML `<table id="...">text</table>` in the CMS text
     * (the AMR cut-off tables of Methodology) is shown as a button that calls
     * this with the id. Without it such a table renders as a table.
     */
    onTerm?: (id: string) => void;
}

const appLinkContext = (
    builtPages: readonly { path: string }[]
): LinkContext => ({
    origin: window.location.origin,
    basePath: ROUTER_BASENAME,
    builtPages,
});

/** `<a>` of CMS text: see classifyLink for the three kinds. */
function MarkdownLink({
    href = "",
    children,
    linkContext,
    ...rest
}: {
    href?: string;
    children?: ReactNode;
    linkContext?: LinkContext;
    [attribute: string]: unknown;
}): ReactElement {
    const { t } = useT("new/Markdown");
    const builtPages = useContext(BuiltPagesContext);
    const target = classifyLink(
        href,
        linkContext ?? appLinkContext(builtPages)
    );
    // Attributes the CMS author wrote (title, class) survive; target/rel are ours.
    const attributes = { ...rest };
    delete attributes.target;
    delete attributes.rel;

    if (target.kind === "internal") {
        return (
            <Link
                {...attributes}
                component={RouterLink}
                to={target.to}
                underline="always"
            >
                {children}
            </Link>
        );
    }
    // An unusable destination (the Markdown parser blanks malformed ones such
    // as a truncated "%2C%") leaves only the text, not a link to this very page.
    if (target.kind === "plain" && target.href === "") {
        return <>{children}</>;
    }
    if (target.kind === "plain") {
        return (
            <Link {...attributes} href={target.href} underline="always">
                {children}
            </Link>
        );
    }
    return (
        <Link
            {...attributes}
            href={target.href}
            target="_blank"
            rel="noopener noreferrer"
            underline="always"
        >
            {children}
            <OpenInNewIcon
                aria-hidden="true"
                fontSize="inherit"
                sx={{ ml: 0.25, verticalAlign: "-0.1em" }}
            />
            <Box component="span" sx={visuallyHidden}>
                {` (${t("newTab")})`}
            </Box>
        </Link>
    );
}

/** Images never grow past the text column; the height follows the width. */
function MarkdownImage(props: Record<string, unknown>): ReactElement {
    return (
        // eslint-disable-next-line jsx-a11y/alt-text -- the CMS author's alt (possibly empty) is passed through
        <img
            {...props}
            // An author who gave no alt text gets an empty one: still valid, and not read out as a file name.
            alt={(props.alt as string | undefined) ?? ""}
            style={{
                ...(props.style as object | undefined),
                maxWidth: "100%",
                height: "auto",
            }}
        />
    );
}

/** A wide table scrolls inside its own keyboard-focusable box, not the page. */
function MarkdownTable(props: Record<string, unknown>): ReactElement {
    const { t } = useT("new/Markdown");
    return (
        <Box
            role="region"
            tabIndex={0}
            aria-label={t("table")}
            sx={{ maxWidth: "100%", overflowX: "auto", my: 2 }}
        >
            <table {...props} />
        </Box>
    );
}

/** A `<table id>` of an author's text is a term (a button) when the page can open one. */
function MarkdownTermOrTable({
    onTerm,
    id,
    children,
    ...rest
}: Record<string, unknown> & {
    onTerm: (id: string) => void;
    id?: string;
    children?: ReactNode;
}): ReactElement {
    if (!id) return <MarkdownTable {...rest}>{children}</MarkdownTable>;
    return (
        <Button
            variant="outlined"
            size="small"
            onClick={() => onTerm(id)}
            sx={{ textTransform: "none", textAlign: "left", my: 0.5 }}
        >
            {children}
        </Button>
    );
}

/**
 * THE renderer for CMS Markdown in the new frontend (content pages, the "?"
 * panel, the filter "i", Methodology, links). Inline HTML works (centred
 * paragraphs, `<img width>`, headings written as HTML). Links into ZooNotify
 * are rewritten by the legacy URL translator and navigate through the router;
 * other links open a new tab, with an icon and an announced "opens in a new
 * tab". Images and tables are capped to the width.
 */
export function Markdown({
    children,
    headingStart = 2,
    linkContext,
    onTerm,
}: MarkdownProps): ReactElement | null {
    const options = useMemo(
        () => ({
            // `&nbsp;` on a line of its own is how authors make a gap.
            forceBlock: true,
            overrides: {
                a: {
                    component: MarkdownLink,
                    props: { linkContext },
                },
                img: { component: MarkdownImage },
                table: onTerm
                    ? { component: MarkdownTermOrTable, props: { onTerm } }
                    : { component: MarkdownTable },
            },
        }),
        [linkContext, onTerm]
    );
    const content = useMemo(
        () =>
            children && children.trim() !== ""
                ? shiftHeadings(compiler(children, options), headingStart)
                : null,
        [children, options, headingStart]
    );
    if (content === null) return null;
    return (
        <Box
            sx={{
                overflowWrap: "anywhere",
                "& h1, & h2, & h3": { mt: 3 },
                "& p": { my: 1.5 },
            }}
        >
            {content}
        </Box>
    );
}
