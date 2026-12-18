import React, { ReactElement, useEffect, useState } from "react";
import {
    AppBar,
    Box,
    Button,
    ButtonGroup,
    Dialog,
    DialogContent,
    DialogTitle,
    IconButton,
    Link,
    List,
    ListItem,
    ListItemButton,
    ListItemText,
    Menu,
    MenuItem,
    Toolbar,
    Typography,
    useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import MenuIcon from "@mui/icons-material/Menu";
import { NavLink, Link as RouterLink, useLocation } from "react-router-dom";
import { useT } from "../i18n/useT";
import { BuiltPage, menuPages } from "../pages";
import { LANGUAGES } from "../i18n/namespaces";

interface HeaderProps {
    /** The pages the menu lists. The app passes BUILT_PAGES. */
    pages: readonly BuiltPage[];
}

const pageTo = (page: BuiltPage): string => `/${page.path}`;

/** The "Daten" dropdown: pages with `group: "data"`. */
function DataMenu({ pages }: { pages: BuiltPage[] }): ReactElement {
    const { t } = useT("new/Layout");
    const location = useLocation();
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    useEffect(() => setAnchor(null), [location.pathname]);
    const active = pages.some((page) =>
        location.pathname.startsWith(pageTo(page))
    );
    return (
        <>
            <Button
                color="inherit"
                aria-haspopup="menu"
                aria-expanded={anchor !== null}
                onClick={(e) => setAnchor(e.currentTarget)}
                sx={
                    active
                        ? {
                              bgcolor: "secondary.main",
                              color: "secondary.contrastText",
                          }
                        : undefined
                }
            >
                {t("menu.data")} ▾
            </Button>
            <Menu
                anchorEl={anchor}
                open={anchor !== null}
                onClose={() => setAnchor(null)}
            >
                {pages.map((page) => (
                    <MenuItem
                        key={page.path}
                        component={RouterLink}
                        to={pageTo(page)}
                        selected={location.pathname.startsWith(pageTo(page))}
                    >
                        {t(page.labelKey)}
                    </MenuItem>
                ))}
            </Menu>
        </>
    );
}

/** The header: ZooNotify (home), the menu of built pages, the language switch. */
export function Header({ pages }: HeaderProps): ReactElement {
    const { t, language: current, changeLanguage } = useT("new/Layout");
    const theme = useTheme();
    const isPhone = !useMediaQuery(theme.breakpoints.up("sm"));
    const location = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);
    const listed = menuPages(pages);
    const topLevel = listed.filter((page) => page.group === undefined);
    const dataPages = listed.filter((page) => page.group === "data");

    // The menu is a phone arrangement: leaving it (navigating, or widening the
    // window) closes it.
    useEffect(() => setMenuOpen(false), [location.pathname, isPhone]);

    return (
        <AppBar position="sticky" component="header" elevation={0}>
            <Toolbar sx={{ gap: 1, minHeight: 54, px: { xs: 2, md: "2vw" } }}>
                <Link
                    component={RouterLink}
                    to="/"
                    color="inherit"
                    underline="none"
                    aria-label={t("header.homeLabel")}
                    sx={{ fontWeight: 700, fontSize: 20, mr: 2 }}
                >
                    {t("header.home")}
                </Link>

                {listed.length > 0 && (
                    <Box
                        component="nav"
                        aria-label={t("header.navigation")}
                        sx={{ display: { xs: "none", sm: "flex" }, gap: 0.5 }}
                    >
                        {dataPages.length > 0 && <DataMenu pages={dataPages} />}
                        {topLevel.map((page) => (
                            <Button
                                key={page.path}
                                component={NavLink}
                                to={pageTo(page)}
                                exact={page.path === ""}
                                color="inherit"
                                sx={{
                                    "&.active": {
                                        bgcolor: "secondary.main",
                                        color: "secondary.contrastText",
                                    },
                                }}
                            >
                                {t(page.labelKey)}
                            </Button>
                        ))}
                    </Box>
                )}

                <Box sx={{ flex: 1 }} />

                <ButtonGroup
                    size="small"
                    variant="outlined"
                    color="inherit"
                    role="group"
                    aria-label={t("header.language")}
                >
                    {LANGUAGES.map((language) => {
                        const active = current === language;
                        return (
                            <Button
                                key={language}
                                lang={language}
                                aria-pressed={active}
                                onClick={() => changeLanguage(language)}
                                sx={
                                    active
                                        ? {
                                              bgcolor: "secondary.main",
                                              color: "secondary.contrastText",
                                              "&:hover": {
                                                  bgcolor: "secondary.main",
                                              },
                                          }
                                        : undefined
                                }
                            >
                                {t(
                                    language === "de"
                                        ? "header.languageDe"
                                        : "header.languageEn"
                                )}
                            </Button>
                        );
                    })}
                </ButtonGroup>

                <IconButton
                    color="inherit"
                    aria-label={t("header.openMenu")}
                    aria-haspopup="dialog"
                    aria-expanded={menuOpen}
                    onClick={() => setMenuOpen(true)}
                    sx={{ display: { xs: "inline-flex", sm: "none" } }}
                >
                    <MenuIcon />
                </IconButton>
            </Toolbar>

            <Dialog
                fullScreen
                open={menuOpen && isPhone}
                onClose={() => setMenuOpen(false)}
                aria-labelledby="zn-menu-title"
            >
                <DialogTitle
                    id="zn-menu-title"
                    sx={{ display: "flex", alignItems: "center" }}
                >
                    <Typography component="span" variant="h6" sx={{ flex: 1 }}>
                        {t("menu.title")}
                    </Typography>
                    <IconButton
                        aria-label={t("header.closeMenu")}
                        onClick={() => setMenuOpen(false)}
                        edge="end"
                    >
                        <CloseIcon />
                    </IconButton>
                </DialogTitle>
                <DialogContent>
                    {listed.length === 0 ? (
                        <Typography color="text.secondary">
                            {t("menu.empty")}
                        </Typography>
                    ) : (
                        <Box
                            component="nav"
                            aria-label={t("header.navigation")}
                        >
                            <List>
                                {dataPages.length > 0 && (
                                    <ListItem disablePadding>
                                        <Typography
                                            component="span"
                                            variant="overline"
                                            color="text.secondary"
                                        >
                                            {t("menu.data")}
                                        </Typography>
                                    </ListItem>
                                )}
                                {[...dataPages, ...topLevel].map((page) => (
                                    <ListItem key={page.path} disablePadding>
                                        <ListItemButton
                                            component={NavLink}
                                            to={pageTo(page)}
                                            exact={page.path === ""}
                                        >
                                            <ListItemText
                                                primary={t(page.labelKey)}
                                            />
                                        </ListItemButton>
                                    </ListItem>
                                ))}
                            </List>
                        </Box>
                    )}
                </DialogContent>
            </Dialog>
        </AppBar>
    );
}
