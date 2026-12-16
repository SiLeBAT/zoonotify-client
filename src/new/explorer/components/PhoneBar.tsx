import React, { ReactElement } from "react";
import { Box, Button, NativeSelect } from "@mui/material";
import { useT } from "../../i18n/useT";
import { ViewDefinition } from "../model";
import { View } from "../urlState";
import { MoreMenu, ToolbarActions } from "./Toolbar";

interface PhoneBarProps {
    views: readonly ViewDefinition[];
    view: View;
    activeFilters: number;
    onOpenFilter: () => void;
    onView: (view: View) => void;
    actions: ToolbarActions;
}

/** Below 640 px: Filter (n) · view picker · Teilen ⋯, fixed to the bottom edge. */
export function PhoneBar({
    views,
    view,
    activeFilters,
    onOpenFilter,
    onView,
    actions,
}: PhoneBarProps): ReactElement {
    const { t } = useT("new/Explorer");
    return (
        <Box
            component="nav"
            aria-label={t("phone.bar")}
            sx={{
                display: { xs: "grid", sm: "none" },
                gridTemplateColumns: "auto minmax(0,1fr) auto",
                gap: 1,
                position: "fixed",
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 38,
                p: 1,
                pb: "max(8px, env(safe-area-inset-bottom))",
                bgcolor: "background.paper",
                borderTop: "1px solid",
                borderColor: "divider",
            }}
        >
            <Button variant="outlined" onClick={onOpenFilter}>
                {activeFilters > 0
                    ? t("phone.filterCount", { count: activeFilters })
                    : t("phone.filter")}
            </Button>
            <NativeSelect
                value={view}
                onChange={(e) => onView(e.target.value as View)}
                inputProps={{ "aria-label": t("phone.view") }}
            >
                {views.map((v) => (
                    <option key={v.id} value={v.id}>
                        {t(v.labelKey)}
                    </option>
                ))}
            </NativeSelect>
            <MoreMenu actions={actions} />
        </Box>
    );
}
