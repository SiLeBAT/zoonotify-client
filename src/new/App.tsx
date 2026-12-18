import React, { ReactElement } from "react";
import { BrowserRouter, Route, Switch } from "react-router-dom";
import { ROUTER_BASENAME } from "../app/shared/infrastructure/basePath";
import { BUILT_PAGES, BuiltPage } from "./pages";
import { BuiltPagesContext } from "./markdown/builtPagesContext";
import { Layout } from "./layout/Layout";
import { NotFound } from "./pages/NotFound";
import { Placeholder } from "./pages/Placeholder";

interface AppProps {
    pages?: readonly BuiltPage[];
}

/**
 * The new frontend: every built page at its path, the placeholder for an
 * unbuilt home, the 404 page for the rest. `pages` is for tests; the app uses BUILT_PAGES.
 */
export function App({ pages = BUILT_PAGES }: AppProps): ReactElement {
    return (
        <BuiltPagesContext.Provider value={pages}>
            <BrowserRouter basename={ROUTER_BASENAME}>
                <Layout pages={pages}>
                    <Switch>
                        {pages.map(({ path, Component }) => (
                            <Route
                                key={path}
                                exact={path === ""}
                                path={`/${path}`}
                                component={Component}
                            />
                        ))}
                        {/* Until the home page is built, the root shows the placeholder. */}
                        {!pages.some(({ path }) => path === "") && (
                            <Route exact path="/" component={Placeholder} />
                        )}
                        <Route component={NotFound} />
                    </Switch>
                </Layout>
            </BrowserRouter>
        </BuiltPagesContext.Provider>
    );
}
