import {
  copyFileSync,
  mkdirSync,
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  realpathSync,
} from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import {
  expectedCardFileName,
  REQUIRED_STANDALONE_CARDS,
} from "../assert-manifest-og-card-filenames.mjs";

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

// Nitro finishes its public-asset copy BEFORE postbuild renders the cards.
// Verify Wrangler's generated redirect and Nitro agree before writing any PNG.
// Standalone generator fixtures and non-Worker presets keep only dist/client.
export function cloudflareAssetRoot(distDir) {
  const dist = resolve(distDir);
  const root = dirname(dist);
  const output = join(root, ".output");
  const redirect = join(root, ".wrangler/deploy/config.json");
  const nitroPath = [join(dist, "nitro.json"), join(output, "nitro.json")].find((path) =>
    existsSync(path),
  );
  const nitro = nitroPath ? readJson(nitroPath) : null;
  const worker = nitro?.preset === "cloudflare-module";
  const hasRedirect = existsSync(redirect);
  if (!worker && !hasRedirect && !existsSync(join(output, "server/wrangler.json"))) return null;
  if (!worker || !hasRedirect || !nitroPath) {
    throw new Error(
      "Incomplete Cloudflare build: expected Nitro metadata and Wrangler deploy config.",
    );
  }
  const build = dirname(nitroPath);
  const pointer = readJson(redirect)?.configPath;
  const config = join(build, "server/wrangler.json");
  if (typeof pointer !== "string" || resolve(dirname(redirect), pointer) !== config) {
    throw new Error("Wrangler configPath does not point to the active Nitro Worker.");
  }
  const assets = readJson(config)?.assets?.directory;
  const expected = build === dist ? join(dist, "client") : join(output, "public");
  if (
    typeof assets !== "string" ||
    resolve(dirname(config), assets) !== expected ||
    typeof nitro.publicDir !== "string" ||
    resolve(build, nitro.publicDir) !== expected
  ) {
    throw new Error("Wrangler assets.directory and the expected Nitro publicDir must agree.");
  }
  if (
    !lstatSync(expected).isDirectory() ||
    realpathSync(build) !== join(realpathSync(root), basename(build))
  ) {
    throw new Error("Expected a regular Cloudflare asset directory under the build root.");
  }
  const og = join(expected, "og");
  const dir = lstatSync(og, { throwIfNoEntry: false });
  if (dir && !dir.isDirectory()) {
    throw new Error("Expected an ordinary og directory in the Worker assets.");
  }
  return expected;
}

function requiredCards(distDir) {
  const { documents } = readJson(join(distDir, "seo-manifest.json"));
  if (!Array.isArray(documents) || !documents.length) throw new Error("Empty SEO manifest.");
  const expected = new Set(REQUIRED_STANDALONE_CARDS);
  for (const doc of documents) {
    const card = expectedCardFileName(doc?.metadata?.url);
    if (!card.ok) throw new Error(card.reason);
    expected.add(card.fileName);
  }
  return expected;
}

// The normal PNG, dimensions, filename, and head checks have already passed.
// Never copy dist itself – HTML snapshots must not shadow Worker routes.
export function stageCloudflareOgCards(distDir) {
  const assets = cloudflareAssetRoot(distDir);
  if (!assets) return null;
  const source = join(resolve(distDir), "client/og");
  const og = join(assets, "og");
  if (source !== og) {
    const expected = requiredCards(distDir);
    mkdirSync(og, { recursive: true });
    for (const name of expected) {
      const from = join(source, name);
      const to = join(og, name);
      const existing = lstatSync(to, { throwIfNoEntry: false });
      if (!lstatSync(from).isFile() || (existing && (!existing.isFile() || existing.nlink !== 1))) {
        throw new Error("Expected a regular OG card file for " + name);
      }
      copyFileSync(from, to);
    }
  }
  return assertCloudflareOgCards(distDir);
}

// Read the actual directory listing to detect wrong case even on Windows.
// This check never repairs or regenerates a missing card.
export function assertCloudflareOgCards(distDir) {
  const assets = cloudflareAssetRoot(distDir);
  if (!assets) return null;
  const expected = requiredCards(distDir);
  const og = join(assets, "og");
  const files = new Set(
    readdirSync(og, { withFileTypes: true })
      .filter((file) => file.isFile())
      .map((file) => file.name),
  );
  for (const name of expected) {
    if (!files.has(name)) throw new Error("Missing Worker asset: " + join(og, name));
    const source = readFileSync(join(distDir, "client/og", name));
    if (!source.equals(readFileSync(join(og, name)))) {
      throw new Error("Worker asset differs from validated PNG: " + join(og, name));
    }
  }
  return expected.size;
}
