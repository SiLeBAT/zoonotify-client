import React, { ReactElement } from "react";
import { Alert, Box, Button, Link, Typography } from "@mui/material";
import { useT } from "../../i18n/useT";
import { useSupportEmail } from "../../shell/supportEmail";

/** Chart-sized placeholder; the page shows it only after ~300 ms of loading. */
export function LoadingPane(): ReactElement {
    const { t } = useT("new/Explorer");
    return (
        <Box
            data-testid="loading-pane"
            aria-hidden="true"
            sx={{
                minHeight: 360,
                bgcolor: "action.hover",
                borderRadius: 1,
                display: "grid",
                placeItems: "center",
            }}
        >
            <Typography color="text.secondary">
                {t("states.loading")}
            </Typography>
        </Box>
    );
}

/** The pane keeps its size so the page does not jump between loading and data. */
export const PANE_MIN_HEIGHT = 360;

export function ErrorPane({ onRetry }: { onRetry: () => void }): ReactElement {
    const { t } = useT("new/Explorer");
    const { email } = useSupportEmail();
    const message = t("states.error");
    return (
        <Alert
            severity="error"
            sx={{ minHeight: 80, alignItems: "center" }}
            action={
                <Button color="inherit" size="small" onClick={onRetry}>
                    {t("states.retry")}
                </Button>
            }
        >
            {message}
            {email && (
                // The current frontend's error report: the same subject, the error as the body.
                <>
                    {" "}
                    {t("states.reportPrefix")}{" "}
                    <Link
                        href={`mailto:${email}?subject=ZooNotify-Error-Report&body=${encodeURIComponent(
                            message
                        )}`}
                    >
                        {t("states.reportLink")}
                    </Link>{" "}
                    {t("states.reportSuffix")}
                </>
            )}
        </Alert>
    );
}

export function EmptyPane({ onReset }: { onReset: () => void }): ReactElement {
    const { t } = useT("new/Explorer");
    return (
        <Box
            sx={{
                border: "1px dashed",
                borderColor: "divider",
                borderRadius: 1,
                p: 4,
                textAlign: "center",
                minHeight: 160,
            }}
        >
            <Typography component="p" variant="h6">
                {t("states.empty")}
            </Typography>
            <Link
                component="button"
                type="button"
                underline="always"
                onClick={onReset}
                sx={{ mt: 1 }}
            >
                {t("states.resetFilters")}
            </Link>
        </Box>
    );
}

/** The one short notice about what a link or an organism change dropped. */
export function DroppedNotice({
    text,
    onDismiss,
}: {
    text: string;
    onDismiss: () => void;
}): ReactElement {
    const { t } = useT("new/Explorer");
    return (
        <Alert
            severity="info"
            role="status"
            action={
                <Button color="inherit" size="small" onClick={onDismiss}>
                    {t("states.dismiss")}
                </Button>
            }
        >
            {text}
        </Alert>
    );
}
