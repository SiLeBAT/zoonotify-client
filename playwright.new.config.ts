import { defineConfig, devices } from "@playwright/test";

/**
 * The new frontend's browser suite (e2e/new/, ADR 0012). Separate from
 * playwright.config.ts, which owns the current frontend's CMS-free sweep and
 * the release checks.
 *
 * Unset E2E_BASE_URL, it builds and serves the new frontend itself
 * (`npm run start:e2e:new`, port 8791, served at "/"). Set, it drives a server
 * someone else owns: the /new/ deploy on QA is
 * `E2E_BASE_URL=https://zoonotify-dev.bfr.berlin/new/`. Specs use relative
 * paths only (support/visit.ts), so they pass at either, and the base URL
 * always ends in a slash so that a relative path stays below /new/.
 *
 * E2E_PORT (local only) moves the self-served build off 8791, so worktrees
 * running side by side never reuse each other's server. Unlike E2E_BASE_URL it
 * keeps the recorded CMS and the unrecorded-request guard.
 */
const port = process.env.E2E_PORT ?? "8791";
const raw = process.env.E2E_BASE_URL ?? `http://localhost:${port}/`;
const baseURL = raw.endsWith("/") ? raw : `${raw}/`;
const ownsServer = process.env.E2E_BASE_URL === undefined;

export default defineConfig({
    testDir: "./e2e/new",
    testMatch: "**/*.spec.ts",
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: process.env.CI ? 2 : undefined,
    reporter: process.env.CI
        ? [
              ["github"],
              [
                  "html",
                  { open: "never", outputFolder: "playwright-report-new" },
              ],
          ]
        : [
              ["list"],
              [
                  "html",
                  { open: "never", outputFolder: "playwright-report-new" },
              ],
          ],
    outputDir: "test-results-new",
    use: {
        baseURL,
        trace: "on-first-retry",
        screenshot: "only-on-failure",
    },
    // The two widths the definition of done names. Same browser, only the
    // viewport differs, so a failure is about layout and not about a device.
    projects: [
        {
            name: "desktop-1280",
            use: {
                ...devices["Desktop Chrome"],
                viewport: { width: 1280, height: 800 },
            },
        },
        {
            name: "phone-360",
            use: {
                ...devices["Desktop Chrome"],
                viewport: { width: 360, height: 740 },
            },
        },
    ],
    webServer: ownsServer
        ? {
              command:
                  port === "8791"
                      ? "npm run start:e2e:new"
                      : `npm run clean && npx cross-env APP_FRONTEND=new NODE_ENV=development npm run cp:all && npx cross-env APP_FRONTEND=new webpack-dev-server --port ${port}`,
              url: baseURL,
              // ts-loader type-checks the whole app before the first byte.
              timeout: 300_000,
              reuseExistingServer: !process.env.CI,
              stdout: "pipe",
              stderr: "pipe",
          }
        : undefined,
});
