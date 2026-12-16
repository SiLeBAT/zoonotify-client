import React, { Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
    CircularProgress,
    CssBaseline,
    StyledEngineProvider,
    ThemeProvider,
} from "@mui/material";
import "./i18n/i18n";
import { newTheme } from "./theme/theme";
import { App } from "./App";

/** Entry of the new frontend (APP_FRONTEND=new, ADR 0012). */
const container = document.querySelector("#application");
if (!container) {
    throw new Error("Root container '#application' not found");
}

createRoot(container).render(
    <StyledEngineProvider injectFirst>
        <ThemeProvider theme={newTheme}>
            <CssBaseline />
            {/* No words here: translations are what is being waited for. */}
            <Suspense fallback={<CircularProgress aria-busy="true" />}>
                <App />
            </Suspense>
        </ThemeProvider>
    </StyledEngineProvider>
);
