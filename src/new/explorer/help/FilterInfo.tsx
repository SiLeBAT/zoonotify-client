import React, { ReactElement, ReactNode, useRef, useState } from "react";
import { Box, IconButton } from "@mui/material";
import { useT } from "../../i18n/useT";
import { Markdown } from "../../markdown";
import { Language } from "../urlState";
import { InfoSubject } from "./helpSources";
import { useInformation } from "./useInformations";

/**
 * A filter's label with its "i": a disclosure button that opens the CMS `informations` text in
 * place, under the label. Works by touch and keyboard (a button, not a hover tooltip). Without a
 * CMS text for the subject there is no "i" and the label renders as it is.
 *
 * `name` is the label's text (for the button's accessible name), `id` makes the text's id unique
 * (the rail and the phone filter page can both be mounted).
 */
export function FilterInfo({
    subject,
    name,
    id,
    children,
}: {
    subject: InfoSubject;
    name: string;
    id: string;
    children: ReactNode;
}): ReactElement {
    const { t, language } = useT("new/Help");
    const text = useInformation(subject, language as Language);
    const [open, setOpen] = useState(false);
    const button = useRef<HTMLButtonElement>(null);
    if (!text) return <>{children}</>;
    const close = (): void => {
        setOpen(false);
        button.current?.focus();
    };
    return (
        <Box
            onKeyDown={(e) => {
                if (open && e.key === "Escape") {
                    e.stopPropagation();
                    close();
                }
            }}
        >
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                {children}
                <IconButton
                    ref={button}
                    size="small"
                    aria-label={t("info", { name })}
                    aria-expanded={open}
                    aria-controls={open ? id : undefined}
                    onClick={() => (open ? close() : setOpen(true))}
                    sx={{
                        width: 24,
                        height: 24,
                        fontSize: 13,
                        fontStyle: "italic",
                        fontFamily: "serif",
                        border: "1px solid",
                        borderColor: "text.secondary",
                    }}
                >
                    i
                </IconButton>
            </Box>
            {open && (
                <Box
                    id={id}
                    sx={{
                        mt: 0.5,
                        p: 1,
                        fontSize: 14,
                        borderLeft: "3px solid",
                        borderColor: "primary.main",
                        bgcolor: "action.hover",
                    }}
                >
                    <Markdown headingStart={4}>{text}</Markdown>
                </Box>
            )}
        </Box>
    );
}
