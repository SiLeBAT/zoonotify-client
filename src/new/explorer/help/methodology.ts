import { View } from "../urlState";

export type MethodologyTarget =
    | { internal: true; to: string }
    | { internal: false; href: string };

/**
 * Where "Mehr in der Methodik →" leads. Until the Methodology page is built (#2045) it is the
 * current frontend's start page; once `methodology` is in BUILT_PAGES it opens the page.
 * #2045 narrows this to the view's section: each view has a "Graphiken" entry in the CMS
 * `explanations` (anchors `sec-<id>`, which differ per language, so resolve it by title).
 */
export function methodologyTarget(
    _view: View,
    builtPages: readonly { path: string }[]
): MethodologyTarget {
    return builtPages.some((p) => p.path === "methodology")
        ? { internal: true, to: "/methodology" }
        : { internal: false, href: "/" };
}
