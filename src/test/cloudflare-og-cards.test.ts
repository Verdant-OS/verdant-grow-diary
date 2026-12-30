import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  assertCloudflareOgCards,
  stageCloudflareOgCards,
} from "../../scripts/lib/cloudflareOgCards.mjs";
import { MAX_IMAGE_BYTES } from "../../scripts/validate-public-image-budget.mjs";

const generator = resolve("scripts/generate-seo-artifacts.ts");
let root: string;
let dist: string;
let upload: string;
let wrangler: string;
let redirect: string;

function json(path: string, value: unknown) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value));
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "verdant-asset-test-"));
  dist = join(root, "dist");
  upload = join(root, ".output/public/og");
  wrangler = join(root, ".output/server/wrangler.json");
  redirect = join(root, ".wrangler/deploy/config.json");
  mkdirSync(dirname(upload), { recursive: true });
  json(join(root, ".output/nitro.json"), {
    preset: "cloudflare-module",
    publicDir: "public",
    serverEntry: "server/index.mjs",
    config: { cloudflare: { deployConfig: true } },
  });
  json(redirect, { configPath: "../../.output/server/wrangler.json" });
  json(wrangler, { assets: { directory: "../public" } });
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("Cloudflare share images (#2982)", () => {
  it("puts every rendered PNG in the actual Wrangler assets directory, without HTML or the manifest", () => {
    execFileSync("bun", [generator, dist], { stdio: "pipe" });
    const source = join(dist, "client/og");
    const files = readdirSync(source).sort();
    expect(files).toContain("home.png");
    expect(files).toContain("guides--grow-diary-app.png");
    writeFileSync(join(source, "unlisted.png"), "stale");
    writeFileSync(join(source, "snapshot.html"), "<html/>");
    expect(stageCloudflareOgCards(dist)).toBe(files.length);
    expect(existsSync(join(upload, "home.png"))).toBe(true);
    expect(readdirSync(dirname(upload))).toEqual(["og"]);
    expect(readdirSync(upload).sort()).toEqual(files);
    for (const file of files) {
      expect(file).toMatch(/^[a-z0-9_-]+\.png$/);
      expect(readFileSync(join(upload, file)).equals(readFileSync(join(source, file)))).toBe(true);
    }
  }, 120_000);

  function sample() {
    const doc = { metadata: { url: "https://verdantgrowdiary.com/pricing" } };
    json(join(dist, "seo-manifest.json"), { documents: [doc, doc] });
    mkdirSync(join(dist, "client/og"), { recursive: true });
    for (const name of ["pricing.png", "home.png"]) {
      writeFileSync(join(dist, "client/og", name), "fixture");
    }
  }

  function runPostbuild() {
    writeFileSync(join(dist, "index.html"), "<html/>");
    // Keep the runner, final image-budget gate and staging real. Only the
    // runner's subprocesses before that gate use our prebuilt fixture.
    const preload = join(root, "fixture.cjs");
    writeFileSync(
      preload,
      `
        const child = require("node:child_process");
        const { basename } = require("node:path");
        const { syncBuiltinESMExports } = require("node:module");
        const spawn = child.spawnSync;
        child.spawnSync = (command, args, options) =>
          basename(args[0]) === "validate-public-image-budget.mjs"
            ? spawn(command, args, options)
            : { status: 0 };
        syncBuiltinESMExports();
      `,
    );
    const runner = resolve("scripts/run-postbuild-seo.mjs");
    return spawnSync(process.execPath, ["--require", preload, runner, dist], {
      encoding: "utf8",
      timeout: 15_000,
    });
  }

  it("stages the required cards when the final postbuild validator passes", () => {
    sample();
    const result = runPostbuild();
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("[validate-public-image-budget] OK");
    expect(readdirSync(upload).sort()).toEqual(["home.png", "pricing.png"]);
    for (const name of ["home.png", "pricing.png"]) {
      expect(readFileSync(join(upload, name))).toEqual(readFileSync(join(dist, "client/og", name)));
    }
  });

  it("leaves the upload untouched when the final postbuild validator fails", () => {
    sample();
    writeFileSync(join(dist, "oversize.png"), Buffer.alloc(MAX_IMAGE_BYTES + 1));
    const result = runPostbuild();
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/Image budget exceeded.*oversize\.png/);
    expect(existsSync(upload)).toBe(false);
  });

  it("deduplicates aliases, stages the separate home card, and catches altered bytes", () => {
    sample();
    expect(stageCloudflareOgCards(dist)).toBe(2);
    writeFileSync(join(upload, "pricing.png"), "damaged");
    expect(() => assertCloudflareOgCards(dist)).toThrow(/differs/);
    expect(readFileSync(join(upload, "pricing.png"), "utf8")).toBe("damaged");
  });

  it("fails on missing or wrong-case names even on case-insensitive disks", () => {
    sample();
    stageCloudflareOgCards(dist);
    rmSync(join(upload, "home.png"));
    expect(() => assertCloudflareOgCards(dist)).toThrow(/Missing Worker asset/);
    writeFileSync(join(upload, "Home.png"), "fixture");
    expect(() => assertCloudflareOgCards(dist)).toThrow(/Missing Worker asset/);
  });

  it("rejects an empty manifest instead of passing on home alone", () => {
    json(join(dist, "seo-manifest.json"), { documents: [] });
    expect(() => stageCloudflareOgCards(dist)).toThrow(/Empty SEO manifest/);
  });

  it("does not guess an upload path when the Worker build is incomplete", () => {
    rmSync(redirect);
    expect(() => stageCloudflareOgCards(dist)).toThrow(/Incomplete Cloudflare build/);
    expect(existsSync(upload)).toBe(false);
  });

  it("rejects a stale pointer or an asset directory outside the build", () => {
    json(redirect, { configPath: "../../somewhere/wrangler.json" });
    expect(() => stageCloudflareOgCards(dist)).toThrow(/configPath/);
    json(redirect, { configPath: "../../.output/server/wrangler.json" });
    json(wrangler, { assets: { directory: "../../public" } });
    expect(() => stageCloudflareOgCards(dist)).toThrow(/assets.directory/);
    expect(existsSync(join(root, "public"))).toBe(false);
  });

  it("leaves non-Worker builds and standalone dist fixtures alone", () => {
    rmSync(redirect);
    rmSync(wrangler);
    const nitro = join(root, ".output/nitro.json");
    json(nitro, { preset: "node-server" });
    expect(stageCloudflareOgCards(dist)).toBeNull();
    rmSync(nitro);
    expect(stageCloudflareOgCards(dist)).toBeNull();
    expect(existsSync(upload)).toBe(false);
  });

  it("verifies in place when Nitro and Wrangler already serve dist/client", () => {
    sample();
    json(join(dist, "nitro.json"), { preset: "cloudflare-module", publicDir: "client" });
    json(redirect, { configPath: "../../dist/server/wrangler.json" });
    json(join(dist, "server/wrangler.json"), { assets: { directory: "../client" } });
    expect(stageCloudflareOgCards(dist)).toBe(2);
    expect(existsSync(upload)).toBe(false);
  });
});
