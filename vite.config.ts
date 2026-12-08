// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
// Import the ESM build explicitly. The package's `main` is CJS
// (`dist/index.cjs`) and `require("vite")` from that file throws
// ERR_REQUIRE_CYCLE_MODULE on Node 22 (Vite is ESM-only). The ESM
// entry uses `import` and loads cleanly. Do not switch back to the
// bare package specifier — Node will resolve `main` again.
import { defineConfig } from "@lovable.dev/vite-tanstack-config/dist/index.js";
import { createLogger } from "vite";

import { COLD_START_OPTIMIZE_DEPS } from "./src/lib/build/coldStartOptimizeDeps";

// TEMPORARY DIAGNOSTIC (census flake investigation, draft PR only; removed
// before review). Playwright pipes only the dev server's stderr, so Vite's
// dependency-optimizer info lines ("new dependencies optimized", "optimized
// dependencies changed. reloading") never reach CI logs. Mirror those lines
// to stderr on CI so the census run shows whether, and when, the optimizer
// re-runs and force-reloads every open page mid-test.
const optimizerLogger = createLogger();
const forwardInfo = optimizerLogger.info.bind(optimizerLogger);
optimizerLogger.info = (msg, options) => {
  forwardInfo(msg, options);
  if (process.env.CI && /optimiz|reload|dependencies/i.test(msg)) {
    // Vite tags each environment's lines (client vs ssr) in options.environment.
    const env = String(options?.environment ?? "top-level").replace(/\u001b\[[0-9;]*m/g, "");
    process.stderr.write(`[vite-optimizer ${new Date().toISOString()} ${env}] ${msg}\n`);
  }
};

// TEMPORARY DIAGNOSTIC 2 (draft PR only; removed before review). On CI, report
// every mocked Supabase read the browser abandons: reads that reject (an
// AbortError names the code that started them) and reads still in flight when
// the page is torn down by a full navigation. The browser sends each report as
// a beacon to the dev server, which prints it to stderr for the census log.
const CENSUS_FETCH_PROBE_PATH = "/__census-fetch-probe";
const censusFetchProbeClient = `
if (typeof window !== "undefined" && !window.__censusFetchProbe) {
  window.__censusFetchProbe = true;
  const inflight = new Map();
  let seq = 0;
  const send = (kind, payload) => {
    try {
      navigator.sendBeacon(${JSON.stringify(CENSUS_FETCH_PROBE_PATH)}, JSON.stringify({
        kind, at: Math.round(performance.now()), page: location.pathname + location.search, ...payload,
      }));
    } catch {}
  };
  let lastAbort = null;
  const originalAbort = AbortController.prototype.abort;
  AbortController.prototype.abort = function () {
    Error.stackTraceLimit = 120;
    lastAbort = { at: Math.round(performance.now()), stack: (new Error().stack || "").split("\\n").slice(2, 120)
      .map((l) => l.trim()).filter((l) => /\\/src\\/|tanstack/.test(l))
      .map((l) => l.replace(/https?:\\/\\/[^/]+\\//, "").replace(/\\?[^:)]*/, "")).slice(0, 14).join(" | ") };
    return originalAbort.apply(this, arguments);
  };
  const originalFetch = window.fetch;
  window.fetch = function (input, init) {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!/\\/rest\\/v1\\//.test(url)) return originalFetch.call(this, input, init);
    const id = ++seq;
    const stack = (new Error().stack || "").split("\\n").slice(2, 16).map((l) => l.trim()).join(" | ");
    inflight.set(id, { url: url.replace(/^https?:\\/\\/[^/]+/, ""), stack, startedAt: Math.round(performance.now()), startedOn: location.pathname });
    const pending = originalFetch.call(this, input, init);
    pending.then(
      () => inflight.delete(id),
      (error) => {
        const entry = inflight.get(id);
        inflight.delete(id);
        send("rejected", { ...entry, name: error && error.name, message: String(error && error.message).slice(0, 160), abortedBy: error && error.name === "AbortError" ? lastAbort : null });
      },
    );
    return pending;
  };
  window.addEventListener("pagehide", () => {
    for (const entry of inflight.values()) send("inflight-at-pagehide", entry);
  });
  const srcFrames = (skip) => ((Error.stackTraceLimit = 120), new Error().stack || "").split("\\n").slice(skip, 120)
    .map((l) => l.trim()).filter((l) => /\\/src\\//.test(l))
    .map((l) => l.replace(/https?:\\/\\/[^/]+\\/src\\//, "").replace(/\\?[^:)]*/, ""))
    .filter((l) => !/router\\.tsx/.test(l)).slice(0, 8).join(" | ");
  const domSummary = () => {
    const main = document.querySelector("#main-content");
    const ids = main ? Array.from(main.querySelectorAll("[data-testid]")).slice(0, 12).map((n) => n.getAttribute("data-testid")) : [];
    return { shell: Boolean(main), content: Boolean(document.querySelector("[data-testid=app-shell-page-content]")), loading: /Loading…/.test(document.body.innerText.slice(0, 200)), ids };
  };
  const proto = __CensusQueryObserver.prototype;
  const originalSetOptions = proto.setOptions;
  proto.setOptions = function () {
    if (!this.__censusOrigin) { this.__censusOrigin = srcFrames(2); this.__censusBornAt = Math.round(performance.now()); }
    return originalSetOptions.apply(this, arguments);
  };
  let lastZero = null;
  const originalUnsubscribe = proto.onUnsubscribe;
  proto.onUnsubscribe = function () {
    const query = this.getCurrentQuery();
    const wasFetching = query.state.fetchStatus === "fetching";
    const result = originalUnsubscribe.apply(this, arguments);
    if (wasFetching && query.getObserversCount() === 0) {
      const key = JSON.stringify(query.queryKey).slice(0, 90);
      lastZero = { key, at: performance.now() };
      send("observer-zero", { key, origin: this.__censusOrigin, bornAt: this.__censusBornAt, after: query.state.fetchStatus, unmountStack: srcFrames(2), dom: domSummary() });
    }
    return result;
  };
  const originalSubscribe = proto.onSubscribe;
  proto.onSubscribe = function () {
    const result = originalSubscribe.apply(this, arguments);
    const key = JSON.stringify(this.getCurrentQuery().queryKey).slice(0, 90);
    if (lastZero && lastZero.key === key && performance.now() - lastZero.at < 500) {
      send("observer-return", { key, origin: this.__censusOrigin, bornAt: this.__censusBornAt, delta: Math.round(performance.now() - lastZero.at), dom: domSummary() });
      lastZero = null;
    }
    return result;
  };
}
import { QueryObserver as __CensusQueryObserver } from "@tanstack/react-query";
`;
const censusFetchProbe = {
  name: "census-fetch-probe",
  enforce: "pre" as const,
  apply: () => Boolean(process.env.CI),
  transform(code: string, id: string) {
    if (!id.endsWith("/src/router.tsx")) return null;
    return { code: `${code}\n${censusFetchProbeClient}`, map: null };
  },
  configureServer(server: { middlewares: { use: (path: string, fn: (req: any, res: any) => void) => void } }) {
    server.middlewares.use(CENSUS_FETCH_PROBE_PATH, (req, res) => {
      let body = "";
      req.on("data", (chunk: Buffer) => (body += chunk.toString()));
      req.on("end", () => {
        process.stderr.write(`[census-fetch-probe ${new Date().toISOString()}] ${body.slice(0, 2500)}\n`);
        res.statusCode = 204;
        res.end();
      });
    });
  },
};

// NOTE (TanStack migration): the legacy `staticSocialRouteDocuments` Vite
// plugin (removed with the SPA shell) emitted 74 per-route HTML documents plus
// dist/seo-manifest.json by patching Vite's single index.html. That shell no
// longer exists under SSR. TanStack Start's own pre-renderer was evaluated as
// the replacement and is NOT usable on this template: its preview-server
// plugin imports `dist/server/<entry>.js`, while the nitro/cloudflare preset
// emits `dist/server/index.mjs`, so every pre-render fetch 500s. Restoring the
// SEO artifact pipeline is a separate, owner-approved slice — see the turn
// report. Do not re-emit static route HTML into dist/client: those files would
// shadow the real SSR routes on Cloudflare asset serving.
//
// MCP edge bundle: do NOT wire the Lovable MCP Vite codegen plugin here.
// On Linux/Lovable/CI it esbuild-bundles `src/lib/mcp` into
// `supabase/functions/mcp/index.ts` on configResolved/buildStart. That output
// is not byte-identical to the committed hashed-root file, so every
// vite dev/build rewrote a TREE_HASH_ROOTS path. The committed bundle stays
// hand-synced; regenerate only via an explicit owner-approved path.
export default defineConfig({
  vite: {
    customLogger: optimizerLogger,
    plugins: [censusFetchProbe],
    // Pre-bundle the framework's own imports at startup so the dev server does
    // not re-bundle and force-reload every open page mid-session. See the module.
    optimizeDeps: { include: [...COLD_START_OPTIMIZE_DEPS] },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
