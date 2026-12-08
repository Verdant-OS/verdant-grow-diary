/**
 * Dependencies the Vite dev server must pre-bundle at startup.
 *
 * Imported ONLY by vite.config.ts (dev server) and its contract test, never by
 * app runtime code.
 *
 * Why: TanStack Start excludes its own framework packages from Vite's
 * dependency optimizer, so the scan at startup never sees what those packages
 * import. The browser asks for these modules on its first page load, Vite
 * discovers them mid-run, re-bundles, logs "optimized dependencies changed.
 * reloading" and force-reloads every open page. On CI that reload lands inside
 * running Playwright tests and aborts their reads and navigations (the
 * "Browser census (authenticated)" flake, measured on draft #3225: client
 * environment, about 25 seconds after the server starts). Listing them here
 * puts them in the first bundle, so the cold start ends without a reload.
 *
 * The list is the exact set Vite 8.3.4 reported as "dependencies optimized"
 * on that re-run. If a framework upgrade adds new ones, the same reload line
 * returns in the dev server log, and the new names belong here.
 */
export const COLD_START_OPTIMIZE_DEPS = [
  "@tanstack/history",
  "@tanstack/router-core",
  "@tanstack/router-core/isServer",
  "@tanstack/router-core/ssr/client",
  "@tanstack/router-core/ssr/server",
  "h3-v2",
  "seroval",
] as const;
