import { describe, expect, it } from "vitest";
import type { ConfigEnv, UserConfig } from "vite";

import { COLD_START_OPTIMIZE_DEPS } from "@/lib/build/coldStartOptimizeDeps";

type ViteConfigExport = UserConfig | ((env: ConfigEnv) => UserConfig | Promise<UserConfig>);

async function resolveDevConfig(): Promise<UserConfig> {
  const mod = await import("../../vite.config");
  const exported = mod.default as ViteConfigExport;
  const env: ConfigEnv = { command: "serve", mode: "development", isSsrBuild: false };
  return Promise.resolve(typeof exported === "function" ? exported(env) : exported);
}

describe("Vite dev server pre-bundles the framework's own imports at startup", () => {
  it("lists the seven dependencies Vite re-bundled mid-run on CI", () => {
    // These are the names the dev server logged as "dependencies optimized"
    // right before "optimized dependencies changed. reloading" (draft #3225).
    expect([...COLD_START_OPTIMIZE_DEPS]).toEqual([
      "@tanstack/history",
      "@tanstack/router-core",
      "@tanstack/router-core/isServer",
      "@tanstack/router-core/ssr/client",
      "@tanstack/router-core/ssr/server",
      "h3-v2",
      "seroval",
    ]);
  });

  it("puts every one of them in the resolved dev config's optimizeDeps.include", async () => {
    const resolved = await resolveDevConfig();
    const include = resolved.optimizeDeps?.include ?? [];
    for (const dep of COLD_START_OPTIMIZE_DEPS) {
      expect(include, `${dep} must be pre-bundled at dev-server startup`).toContain(dep);
    }
  });

  it("keeps the preset's own React pre-bundling alongside them", async () => {
    const resolved = await resolveDevConfig();
    const include = resolved.optimizeDeps?.include ?? [];
    expect(include).toEqual(expect.arrayContaining(["react", "react-dom", "react/jsx-runtime"]));
  });
});
