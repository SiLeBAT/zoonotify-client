import React, { ReactElement } from "react";
import { Button } from "@mui/material";
import { useT } from "../../i18n/useT";
import { HELP_PANEL_ID, useHelp } from "./HelpContext";

/**
 * The "?" of the result toolbar: a disclosure button for the view's help panel (HelpPanel). Every
 * view has one, even where no CMS text exists (the panel then holds only the Methodology link).
 */
export function ViewHelp(): ReactElement | null {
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
