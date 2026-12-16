import { createTheme } from "@mui/material/styles";
import {
    primaryColor,
    secondaryColor,
    onPrimaryColor,
    onSecondaryColor,
    errorColor,
} from "../../app/shared/style/Style-MainTheme";

/**
 * Design tokens of the new frontend, from the phone prototype
 * (docs/prototypes/new-frontend-phone/app.html). Brand colours come from the
 * current main theme so the two apps cannot drift apart; everything else is
 * the prototype's. Components read the MUI theme (`theme.palette`,
 * `theme.breakpoints`) and these tokens, never raw hex values.
 */
export const tokens = {
    ink: "#10202e",
    mute: "#566676",
    panel: "#f4f7fa",
    line: "#d3dde5",
    /** Where the layout switches to the phone arrangement (px). */
    phoneBreakpoint: 640,
} as const;

export const newTheme = createTheme({
    breakpoints: {
        // sm is the phone boundary: below it, the menu is full screen and the
        // footer stacks. md/lg keep MUI's defaults.
        values: {
            xs: 0,
            sm: tokens.phoneBreakpoint,
            md: 900,
            lg: 1200,
            xl: 1536,
        },
    },
    palette: {
        mode: "light",
        primary: { main: primaryColor, contrastText: onPrimaryColor },
        secondary: { main: secondaryColor, contrastText: onSecondaryColor },
        error: { main: errorColor },
        text: { primary: tokens.ink, secondary: tokens.mute },
        background: { default: "#ffffff", paper: "#ffffff" },
        divider: tokens.line,
    },
    typography: {
        fontFamily: 'Roboto, system-ui, "Helvetica Neue", Arial, sans-serif',
        fontSize: 15,
        h1: { fontSize: "2rem", fontWeight: 700 },
    },
    components: {
        MuiCssBaseline: {
            styleOverrides: { body: { overflowX: "clip" } },
        },
        MuiButtonBase: { defaultProps: { disableRipple: true } },
    },
});
