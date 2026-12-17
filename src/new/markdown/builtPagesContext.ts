import { createContext } from "react";

/**
 * The pages the new frontend has built, for link rewriting. The app provides
 * BUILT_PAGES (App.tsx) so the Markdown module does not import `pages.ts`
 * (which imports the pages that render Markdown). Without a provider no page
 * counts as built, and links into ZooNotify stay plain links to the current
 * frontend.
 */
export const BuiltPagesContext = createContext<readonly { path: string }[]>([]);
