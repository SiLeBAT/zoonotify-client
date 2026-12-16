import React, { ReactElement, useSyncExternalStore } from "react";
import { Alert } from "@mui/material";
import {
    isCmsAvailable,
    subscribeToCmsAvailability,
} from "../../app/shared/infrastructure/api/cmsAvailability";
import { useT } from "../i18n/useT";

/** Warning under the header while the CMS cannot deliver data. */
export function OutageNotice(): ReactElement | null {
    const { t } = useT("new/Layout");
    const available = useSyncExternalStore(
        subscribeToCmsAvailability,
        isCmsAvailable
    );
    if (available) return null;
    return (
        <Alert severity="warning" role="alert" sx={{ borderRadius: 0 }}>
            {t("outage")}
        </Alert>
    );
}
