import React, { ReactElement, useState } from "react";
import { Box, Button, Menu, MenuItem } from "@mui/material";
import { useT } from "../../i18n/useT";
import { useHelp } from "../help/HelpContext";
import { ViewHelp } from "../help/ViewHelp";
import { ExplorerUrlState } from "../urlState";

export interface ToolbarActions {
    share: () => void;
    /** Present when the open view can build a CSV. */
    csv?: () => void;
    /** Present when the open view can build a PNG. */
    png?: () => void;
}

/** Share, CSV and PNG (what the view offers) and the "?" hook point. Desktop and tablet. */
export function Toolbar({
    actions,
    state,
}: {
    actions: ToolbarActions;
    state: ExplorerUrlState;
}): ReactElement {
    const { t } = useT("new/Explorer");
    return (
        <Box
            role="toolbar"
            aria-label={t("toolbar.label")}
            sx={{
                display: { xs: "none", sm: "flex" },
                gap: 1,
                flexWrap: "wrap",
            }}
        >
            <ViewHelp dataset={state.dataset} view={state.view} />
            {actions.png && (
                <Button
                    variant="outlined"
                    size="small"
                    aria-label={t("toolbar.pngLabel")}
                    onClick={actions.png}
                >
                    {t("toolbar.png")}
                </Button>
            )}
            {actions.csv && (
                <Button
                    variant="outlined"
                    size="small"
                    aria-label={t("toolbar.csvLabel")}
                    onClick={actions.csv}
                >
                    {t("toolbar.csv")}
                </Button>
            )}
            <Button variant="outlined" size="small" onClick={actions.share}>
                {t("toolbar.share")}
            </Button>
        </Box>
    );
}

/** The phone bar's "Teilen ⋯" menu: the same actions behind one button. */
export function MoreMenu({
    actions,
}: {
    actions: ToolbarActions;
}): ReactElement {
    const { t } = useT("new/Explorer");
    const { t: tHelp } = useT("new/Help");
    const help = useHelp();
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const run = (action: (() => void) | undefined) => (): void => {
        setAnchor(null);
        action?.();
    };
    return (
        <>
            <Button
                variant="outlined"
                aria-haspopup="menu"
                aria-expanded={anchor !== null}
                aria-label={t("phone.more")}
                onClick={(e) => setAnchor(e.currentTarget)}
            >
                {t("toolbar.share")} ⋯
            </Button>
            <Menu
                anchorEl={anchor}
                open={anchor !== null}
                onClose={() => setAnchor(null)}
            >
                {help && (
                    <MenuItem
                        aria-expanded={help.open}
                        onClick={() => {
                            const from = anchor;
                            setAnchor(null);
                            help.toggle(from);
                        }}
                    >
                        {tHelp("menu")}
                    </MenuItem>
                )}
                <MenuItem onClick={run(actions.share)}>
                    {t("toolbar.share")}
                </MenuItem>
                {actions.png && (
                    <MenuItem onClick={run(actions.png)}>
                        {t("toolbar.pngLabel")}
                    </MenuItem>
                )}
                {actions.csv && (
                    <MenuItem onClick={run(actions.csv)}>
                        {t("toolbar.csvLabel")}
                    </MenuItem>
                )}
            </Menu>
        </>
    );
}
