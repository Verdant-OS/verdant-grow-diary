#!/usr/bin/env node
/**
 * Sentinel mirror sync — the fixer half of check-sentinel-version-parity.mjs.
 *
 * The parity gate can tell you GEMINI.md's embedded SENTINEL-CORE has drifted
 * from AGENTS.md, and that the 18 governance files disagree on
 * Sentinel-Version, but it cannot repair either. Both are mechanical, and
 * doing them by hand is how a governance edit ends up failing CI twice: once
 * for the un-bumped version, once for the un-synced mirror. (Same fixer +
 * checker split as sync-edge-shared.mjs / verify-edge-shared-in-sync.mjs.)
 *
 * Usage:
 *   node scripts/sync-sentinel-mirror.mjs
 *       Re-embed AGENTS.md into GEMINI.md between the SENTINEL-CORE markers.
 *
 *   node scripts/sync-sentinel-mirror.mjs --set-version=2026-08-09.2
 *       Also stamp that Sentinel-Version across all 18 governance files first.
 *
 *   node scripts/sync-sentinel-mirror.mjs --check
 *       Report drift without writing (exit 1 if a write would be needed).
 *
 * Line endings are preserved as written; the parity gate normalizes CRLF
 * before comparing, so a CRLF checkout stays green.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const CANONICAL = "AGENTS.md";

/** Must match check-sentinel-version-parity.mjs exactly. */
const GOVERNANCE_FILES = [
  "AGENTS.md",
  "GEMINI.md",
  "CLAUDE.md",
  ".grok/rules/verdant-grok-role.md",
  "docs/agents/README.md",
  "docs/agents/HANDOFF_PROTOCOL.md",
  "docs/agents/roles/grok.md",
  "docs/agents/roles/claude.md",
  "docs/agents/roles/codex.md",
  "docs/agents/roles/gemini.md",
  "docs/agents/roles/canopy.md",
  "docs/agents/roles/graft.md",
  "docs/agents/roles/root-cause.md",
  "docs/agents/roles/trellis.md",
  "docs/agents/roles/verdante.md",
  "docs/agents/roles/chemdawg.md",
  "docs/agents/roles/golden-toad.md",
  "docs/agents/roles/harvest.md",
];

/** Must match check-sentinel-version-parity.mjs exactly. */
const CONSTITUTION_DOCS = [
  "docs/agents/constitution/product-domains.md",
  "docs/agents/constitution/release-and-review.md",
  "docs/agents/constitution/reference.md",
  "docs/agents/constitution/changelog.md",
];
const INSTRUCTION_BASENAME_RE = /^(?:AGENTS|CLAUDE|GEMINI)\.md$/i;
const SKIP_WALK_DIRS = new Set(["node_modules", ".git", "dist", "coverage", ".output", ".nitro"]);
const ROOT_INSTRUCTION_FILES = new Set(["AGENTS.md", "CLAUDE.md", "GEMINI.md"]);

function walkInstructionFiles(dir = ".", acc = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const entry of entries) {
    const path = dir === "." ? entry.name : join(dir, entry.name).replaceAll("\\", "/");
    if (entry.isDirectory()) {
      if (SKIP_WALK_DIRS.has(entry.name)) continue;
      if (path === "docs/agents/roles") continue;
      walkInstructionFiles(path, acc);
      continue;
    }
    if (!INSTRUCTION_BASENAME_RE.test(entry.name)) continue;
    if (ROOT_INSTRUCTION_FILES.has(path)) continue;
    acc.push(path);
  }
  return acc;
}

function nestedInstructionFiles() {
  return walkInstructionFiles().sort();
}

function existingConstitutionDocs() {
  return CONSTITUTION_DOCS.filter((path) => existsSync(path));
}

function versionedGovernedFiles() {
  const nestedVersioned = nestedInstructionFiles().filter(
    (path) => !/(?:^|\/)CLAUDE\.md$/i.test(path),
  );
  return [...GOVERNANCE_FILES, ...nestedVersioned, ...existingConstitutionDocs()];
}

/** GEMINI core is AGENTS.md today; moved files append only when they exist. */
function composedGeminiCore() {
  const agents = readFileSync(CANONICAL, "utf8");
  const extras = [];
  for (const path of nestedInstructionFiles()) {
    if (!/(?:^|\/)AGENTS\.md$/i.test(path)) continue;
    extras.push(`\n\n<!-- nested:${path} -->\n${readFileSync(path, "utf8").replace(/\n+$/, "")}`);
  }
  for (const path of existingConstitutionDocs()) {
    extras.push(`\n\n<!-- nested:${path} -->\n${readFileSync(path, "utf8").replace(/\n+$/, "")}`);
  }
  if (extras.length === 0) return agents;
  return agents.replace(/\n+$/, "") + extras.join("") + "\n";
}

const VERSION_RE = /(Sentinel-Version:\s*)([0-9]{4}-[0-9]{2}-[0-9]{2}\.[0-9]+)/g;
const VERSION_FORMAT = /^[0-9]{4}-[0-9]{2}-[0-9]{2}\.[0-9]+$/;
const CORE_BEGIN = /<!-- SENTINEL-CORE:BEGIN[^>]*-->/;
const CORE_END = /<!-- SENTINEL-CORE:END[^>]*-->/;

const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const setVersion = args.find((a) => a.startsWith("--set-version="))?.split("=")[1];

if (setVersion && !VERSION_FORMAT.test(setVersion)) {
  console.error(`Invalid --set-version "${setVersion}". Expected YYYY-MM-DD.N`);
  process.exit(2);
}

const changed = [];

if (setVersion) {
  for (const file of versionedGovernedFiles()) {
    const text = readFileSync(file, "utf8");
    const next = text.replace(VERSION_RE, `$1${setVersion}`);
    if (next === text) continue;
    if (!checkOnly) writeFileSync(file, next);
    changed.push(`${file}: Sentinel-Version → ${setVersion}`);
  }
}

// Re-embed AGENTS.md into GEMINI.md. Read AFTER the version stamp so the
// mirror carries the new version rather than the old one.
const agents = composedGeminiCore();
const gemini = readFileSync("GEMINI.md", "utf8");
const begin = CORE_BEGIN.exec(gemini);
const end = CORE_END.exec(gemini);

if (!begin || !end) {
  console.error(
    "GEMINI.md: SENTINEL-CORE markers not found. Gemini cannot follow a link to " +
      "AGENTS.md, so the constitution must stay inline between those markers.",
  );
  process.exit(1);
}

const embedded = gemini.slice(begin.index + begin[0].length, end.index);
const normalize = (s) => s.replace(/\r\n/g, "\n").trim();

if (normalize(embedded) !== normalize(agents)) {
  const rebuilt =
    gemini.slice(0, begin.index + begin[0].length) +
    "\n" +
    agents.replace(/\r\n/g, "\n").replace(/\n+$/, "") +
    "\n" +
    gemini.slice(end.index);
  if (!checkOnly) writeFileSync("GEMINI.md", rebuilt);
  changed.push("GEMINI.md: embedded SENTINEL-CORE re-synced from AGENTS.md");
}

const BLOCK_PATH = "docs/agents/SENTINEL_BLOCK.md";
if (existsSync(BLOCK_PATH)) {
  const agentsVersion = /Sentinel-Version:\s*([0-9]{4}-[0-9]{2}-[0-9]{2}\.[0-9]+)/.exec(
    readFileSync(CANONICAL, "utf8"),
  )?.[1];
  const blockText = readFileSync(BLOCK_PATH, "utf8");
  const blockVersion = /Sentinel-Version:\s*([0-9]{4}-[0-9]{2}-[0-9]{2}\.[0-9]+)/.exec(blockText)?.[1];
  if (agentsVersion && blockVersion !== agentsVersion) {
    const next = blockText.replace(VERSION_RE, `$1${agentsVersion}`);
    const stamped = new RegExp(`Sentinel-Version:\\s*${agentsVersion.replace(".", "\\.")}`).test(next);
    if (next === blockText || !stamped) {
      console.error(
        `${BLOCK_PATH}: Sentinel-Version stamp is missing or not replaceable, so it was not ` +
          `set to ${agentsVersion}.`,
      );
      process.exit(1);
    }
    if (!checkOnly) writeFileSync(BLOCK_PATH, next);
    changed.push(`${BLOCK_PATH}: Sentinel-Version → ${agentsVersion}`);
  }
}

if (changed.length === 0) {
  console.log("[sync-sentinel-mirror] already in sync — nothing to do.");
  process.exit(0);
}

for (const line of changed) console.log(`[sync-sentinel-mirror] ${line}`);

if (checkOnly) {
  console.error(
    `\n${changed.length} change(s) needed. Run: node scripts/sync-sentinel-mirror.mjs` +
      (setVersion ? ` --set-version=${setVersion}` : ""),
  );
  process.exit(1);
}

console.log(
  `[sync-sentinel-mirror] wrote ${changed.length} change(s). ` +
    "Verify with: node scripts/check-sentinel-version-parity.mjs",
);
