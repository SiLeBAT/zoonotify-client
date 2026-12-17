import React, { ReactElement } from "react";
import { Button } from "@mui/material";
import { useT } from "../../i18n/useT";
import { Dataset, View } from "../urlState";
import { HELP_PANEL_ID, useHelp } from "./HelpContext";

export interface ViewHelpProps {
    dataset: Dataset;
    view: View;
}

/**
 * The "?" of the result toolbar: a disclosure button for the view's help panel (HelpPanel). Every
 * view has one, even where no CMS text exists (the panel then holds only the Methodology link).
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function ViewHelp(_props: ViewHelpProps): ReactElement | null {
    const { t } = useT("new/Help");
    const help = useHelp();
    if (!help) return null;
    return (
        <Button
            variant="outlined"
            size="small"
            aria-label={t("toggle")}
            aria-expanded={help.open}
            aria-controls={help.open ? HELP_PANEL_ID : undefined}
            onClick={(e) => help.toggle(e.currentTarget)}
            sx={{ minWidth: 36 }}
        >
            ?
        </Button>
    );
}
