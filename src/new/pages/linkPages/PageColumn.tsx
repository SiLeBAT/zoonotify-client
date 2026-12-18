import React, { ReactElement, ReactNode } from "react";
import { Box } from "@mui/material";

/** The reading column the link pages share. */
export function PageColumn({
    children,
}: {
    children: ReactNode;
}): ReactElement {
    return (
        <Box
            sx={{
                px: { xs: 2, md: "5vw" },
                py: { xs: 3, md: 5 },
                maxWidth: 960,
                mx: "auto",
            }}
        >
            {children}
        </Box>
    );
}
