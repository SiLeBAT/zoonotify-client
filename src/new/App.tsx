import React, { ReactElement } from "react";
import { BrowserRouter, Route, Switch } from "react-router-dom";
import { ROUTER_BASENAME } from "../app/shared/infrastructure/basePath";
import { BUILT_PAGES, BuiltPage } from "./pages";
import { Layout } from "./layout/Layout";
import { Placeholder } from "./pages/Placeholder";

interface AppProps {
    pages?: readonly BuiltPage[];
}

/**
 * The new frontend: every built page at its path, the placeholder for the
 * rest. `pages` is for tests; the app uses BUILT_PAGES.
 */
export function App({ pages = BUILT_PAGES }: AppProps): ReactElement {
    return (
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
                    <Route component={Placeholder} />
                </Switch>
            </Layout>
        </BrowserRouter>
    );
}
