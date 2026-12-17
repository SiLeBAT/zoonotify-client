import { ReactElement } from "react";
import { Dataset, View } from "../urlState";

export interface ViewHelpProps {
    dataset: Dataset;
    view: View;
}

/**
 * HOOK POINT for the "?" help panel (#2037). The toolbar renders this next to Share/CSV/PNG and
 * the result header reserves the panel's place under the tabs. It renders nothing until #2037
 * replaces this body: tooltip text first, then the CMS `*-information` text, then the link to
 * the Methodology section. Keep the props; add what the panel needs through its own context.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function ViewHelp(_props: ViewHelpProps): ReactElement | null {
    return null;
}
