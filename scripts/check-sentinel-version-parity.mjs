#!/usr/bin/env node
/**
 * Sentinel-Version parity and bump check.
 *
 * GEMINI.md mirrors the full universal constitution in AGENTS.md because Gemini cannot
 * follow a link to get context. Duplication invites drift. Three rules together close it:
 *
 *   PARITY  every governance file carries the same Sentinel-Version.
 *   MIRROR  GEMINI.md's embedded constitution matches AGENTS.md (except line endings).
 *   BUMP    if a governance file's content changed against the base revision, its
 *           Sentinel-Version must have changed too.
 *
 * They compose. Editing a safety rule in AGENTS.md trips BUMP, which forces a new
 * version, which trips PARITY on the other seventeen files until each is updated — so the
 * GEMINI.md mirror lands in the same commit and in front of a reviewer.
 *
 * PARITY alone is not enough, and an earlier version of this file claimed otherwise. If
 * you change AGENTS.md and touch no version, all eighteen still agree and PARITY passes.
 * That check catches divergent versions, never unchanged versions beside changed content.
 * BUMP is the half that was missing.
 *
 * BUMP needs a base revision. When one cannot be resolved the result is NOT_MEASURED, and
 * in CI that is a failure — a guarantee that cannot be verified is not reported as met.
 */
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const VERSION_RE = /Sentinel-Version:\s*([0-9]{4}-[0-9]{2}-[0-9]{2}\.[0-9]+)/;

/** AGENTS.md is canonical; the rest must agree with it. */
const CANONICAL = "AGENTS.md";
const MIRRORS = [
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
const ALL = [CANONICAL, ...MIRRORS];

/**
 * Nested instruction files are governed like the root eighteen. Discovery is a
 * general walk: any AGENTS.md, CLAUDE.md, or GEMINI.md at any depth.
 *
 * docs/agents/roles/claude.md and docs/agents/roles/gemini.md are role files
 * already in ALL. They are not nested bridges, so the walk skips that directory.
 *
 * The four constitution docs below do not exist yet. They are listed explicitly
 * because a glob of docs/agents/constitution/** would also govern roster.md,
 * handoff-procedure.md and testing-standard.md, which this split does not move.
 */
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

function instructionFilesAt(sha) {
  try {
    const listing = execFileSync("git", ["ls-tree", "-r", "--name-only", sha], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return listing
      .split("\n")
      .map((path) => path.trim())
      .filter((path) => {
        if (!path) return false;
        const base = path.split("/").pop() ?? "";
        if (!INSTRUCTION_BASENAME_RE.test(base)) return false;
        if (ROOT_INSTRUCTION_FILES.has(path)) return false;
        if (path.startsWith("docs/agents/roles/")) return false;
        return true;
      });
  } catch {
    return [];
  }
}

function existingConstitutionDocs() {
  return CONSTITUTION_DOCS.filter((path) => existsSync(path));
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

function isNestedClaudeBridge(path) {
  return /(?:^|\/)CLAUDE\.md$/i.test(path);
}

function nestedClaudeBridgeOk(text) {
  return text.replace(/\r\n/g, "\n").replace(/\n+$/, "") === "@AGENTS.md";
}

const ROLE_FILES = [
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

const REQUIRED_STARTUP_GATE = `MANDATORY STARTUP GATE

Before analysis, research, commands, edits, writes, outreach, deployment,
or recommendations, return:

\`\`\`text
SENTINEL_ACK
agent:
assigned_role:
sentinel_version:
files_read:
current_task:
scope:
out_of_scope:
conflicts_found:
data_access_status:
write_permission:
\`\`\`

If a required file is missing or conflicting, return:

\`\`\`text
STATUS: BLOCKED — AGENT CONTEXT INCOMPLETE
\`\`\`

Do not continue until the context issue is resolved.`;

const REQUIRED_COVERAGE_STARTUP_GATE = `MANDATORY STARTUP GATE

Before analysis, research, commands, edits, writes, outreach, deployment,
or recommendations, return:

\`\`\`text
SENTINEL_ACK
agent:
assigned_role:
sentinel_version:
files_read:
open_handoffs_checked:
current_task:
scope:
out_of_scope:
conflicts_found:
data_access_status:
write_permission:
\`\`\`

If a required file is missing or conflicting, return:

\`\`\`text
STATUS: BLOCKED — AGENT CONTEXT INCOMPLETE
\`\`\`

Do not continue until the context issue is resolved.`;

/**
 * CURRENT_STATE.md is deliberately absent from this list. It was imported here until
 * 2026-08-21, when it measured 153,142 bytes / ~27,400 tokens — 19.1% of every context
 * window, re-sent on every turn of every session regardless of whether that session went
 * near operating state. CLAUDE.md now instructs an explicit read instead.
 *
 * That trade only holds while the instruction survives, so it is asserted below as
 * CLAUDE_STATE_READ_INSTRUCTION and CLAUDE_STATE_READ_STEP, pinned verbatim. Deleting an import is visible in a diff; deleting a sentence is not,
 * and an agent with no path to operating state reasons from stale production facts —
 * exactly what this file exists to prevent.
 */
const CLAUDE_IMPORTS = `@AGENTS.md
@docs/agents/roles/claude.md`;

/**
 * The two imperative sentences that replaced the CURRENT_STATE.md import, pinned verbatim.
 * A bare pathname match is not enough: CLAUDE.md mentions the path incidentally in several
 * other places, so an edit could delete every actual read instruction and still satisfy a
 * substring check — the same source-text-scan failure AGENTS.md records for
 * playwright-action-timeout-fence. Comparison is whitespace-normalized so a prose re-wrap
 * is not a violation; any wording or ordering change is.
 */
const CLAUDE_STATE_READ_INSTRUCTION =
  "**`docs/agents/CURRENT_STATE.md` is deliberately NOT imported — read its \"Start here\" " +
  "section with a file tool before you acknowledge.**";
const CLAUDE_STATE_READ_STEP =
  "1. Read the \"Start here\" section of `docs/agents/CURRENT_STATE.md`, then confirm all three context files were loaded.";

/** Collapse whitespace runs so line-wrapping differences cannot defeat an exact-copy pin. */
function normalizeWhitespace(text) {
  return text.replace(/\s+/g, " ").trim();
}

/**
 * Operative prose only: fenced code blocks (backtick and tilde), HTML comments, and
 * blockquoted lines removed. A pinned
 * imperative retained solely inside a fenced "obsolete example" or a quoted historical
 * copy is not an instruction to the reader, so the pins must appear in what remains.
 * Inline code spans stay — the operative sentences themselves carry the pathname in
 * backticks, and an inline span is still read as prose.
 */
function operativeProse(text) {
  // Strip to a fixpoint: a single pass can leave a recombined delimiter (removing
  // "<!-- x -->" from "<!<!-- x -->-- pin -->" leaves "<!-- pin -->" intact), which
  // CodeQL flags as incomplete sanitization and which here would let a pin survive
  // inside a comment. Every replacement only deletes, so the loop terminates.
  let previous;
  do {
    previous = text;
    text = text
      .replace(/```[\s\S]*?```/g, "")
      .replace(/~~~[\s\S]*?~~~/g, "")
      .replace(/<!--[\s\S]*?-->/g, "");
  } while (text !== previous);
  return text
    .split("\n")
    .filter((line) => !/^\s*>/.test(line))
    .join("\n");
}

/*
 * Known residual, accepted deliberately: a copy inside a 4-space-indented code block
 * (outside a list) or after an unclosed fence would still read as operative here.
 * Stripping indented lines is not safe — CLAUDE.md's own operative step list uses
 * indented continuation lines, and in list context 4-space indentation is prose, not
 * code; a regex cannot tell the two apart without a real Markdown parser. The
 * compensating control is unchanged: any such edit to CLAUDE.md still trips BUMP and
 * lands in front of a human reviewer as a diff. This gate is a tripwire, not the only
 * defense.
 */

const LEGACY_ARCHIVE = "docs/archive/legacy/verdant-master-prompt-legacy.md";
const LEGACY_HEADER = `> LEGACY — NOT ACTIVE AGENT INSTRUCTIONS
>
> Preserved for historical reference only.
> Current instructions are defined by \`/AGENTS.md\`.`;

/** Markers proving GEMINI.md still carries the full embedded constitution rather than a link. */
const CORE_BEGIN = "<!-- SENTINEL-CORE:BEGIN";
const CORE_END = "<!-- SENTINEL-CORE:END";

const problems = [];
const notes = [];

function versionIn(text) {
  const match = VERSION_RE.exec(text);
  return match ? match[1] : null;
}

/**
 * From 2026-11-20.1 the routing and smoke paragraphs live once in
 * docs/agents/SENTINEL_BLOCK.md. Each governance file must point at that file
 * and at the start page, and the block must still contain every moved copy.
 * Older versions keep the previous layout. Deleting the block, or a sentence
 * from it, fails this check. The GEMINI.md constitution mirror is unchanged.
 */
function requiresSharedBlock(version) {
  if (!version) return false;
  const [date, revision] = version.split(".");
  return date > "2026-11-20" || (date === "2026-11-20" && BigInt(revision) >= 1n);
}

const SHARED_POINTERS = [
  "Sentinel block (read, do not restate): docs/agents/SENTINEL_BLOCK.md",
  "Start page (do not restate): docs/agents/START_HERE.md",
];

/** Full moved copies. Operative prose must still contain each one. */
const SENTINEL_BLOCK_PINS = [
  "Independent acceptance routing: select an **actually available, eligible independent\nreviewer session** for the complete scope under `docs/agents/OWNERSHIP.md` \u00a74.3.\n**Blue Dream and Critical Mass are retired from future routing**; preserve historical\nreceipts. **Codex** remains eligible on work Codex neither authored nor repaired.\nA **non-contributing Claude or Grok review session** may give independent acceptance,\nincluding for Codex-authored work; **Durban Poison** remains eligible when available.\nExclude every author and repairer even after a task transfer. A shared GitHub identity\nalone does not establish independence: record session, role, contributor exclusions,\nfull 40-character head SHA, complete scope, evidence and verdict.\nThe merge gate still requires **all 39 required checks** and an independent\n**PASS at the exact head SHA**, with no P1 or P2; seats are named only in the roster. **Graft** retains only its existing\nOWNERSHIP.md low-risk allowlist on work Graft neither authored nor repaired; governance,\nprotected or mixed scopes still need an eligible outside reviewer. Required CI and\nsupplemental evidence, protected-file gates, holds, merge queue and founder-only\nproduction controls remain. Codex uses normal pushes only: no force-push, merge,\nPublish, SQL apply or production Supabase writes. Drafts remain draft.\nCheck the existing request and receipt before pinging; keep one current review request\nper PR/full head with owner, permalink and requested/running/blocked/verdict/superseded\nstate. Transfer an unavailable reviewer once to an eligible fallback; otherwise record\nBLOCKED. A new head invalidates the old verdict; pending, acknowledgments and silence\nare not PASS. Preserve a still-valid independent review without a duplicate request.\n\nHosted smoke/verification uses **https://verdantgrowdiary.com** only. Keep\nE2E_BASE_URL and E2E_GROW_1_PLANT_URL there. Before a smoke write, verify the\ndisposable test account owns the fixture grow and its selected tent/plant;\ntag every saved grow record `[smoke <timestamp>]`. Never write customer data or\nuse the KEEP account. Stop a write if identity, ownership or tagging cannot\nbe verified; report that exact safety gap rather than proposing another host.\nLocal/CI fixtures validate code, not production. Repository integration follows\nthe explicit merge gate in AGENTS.md; it is not production acceptance. No\nPublish, production APPLY, real charge, role/auth change, device control or\nAction Queue operation is authorized here. Existing owner locks remain.\nSee docs/production-only-verification-runbook.md.",
  "Independent acceptance routing: the Coordinator selects an actually available Reviewer seat (A, B, C, or D) for the complete scope under `docs/agents/OWNERSHIP.md` \u00a74.3.\n**Critical Mass is retired from future routing**; preserve historical receipts. Reviewer C, Reviewer D, and QA are active. Holders are named only in the roster.\nExclude every author and repairer even after a task transfer. A shared GitHub identity\nalone does not establish independence: record session, role, contributor exclusions,\nfull 40-character head SHA, complete scope, evidence and verdict.\nThe Merge Steward's gate still requires **all 39 required checks** and an independent\n**PASS at the exact head SHA**, with no P1 or P2. **Graft** retains only its existing\nOWNERSHIP.md low-risk allowlist on work Graft neither authored nor repaired; governance,\nprotected or mixed scopes still need an eligible outside reviewer. Required CI and\nsupplemental evidence, protected-file gates, holds, merge queue and founder-only\nproduction controls remain. Builder and Fixer seats use normal pushes only: no force-push, merge,\nPublish, SQL apply or production Supabase writes. Drafts remain draft.\nThe Merge Steward has no authority over the PR #1971 hold, which stays with the Coordinator.\nCheck the existing request and receipt before pinging; keep one current review request\nper PR/full head with owner, permalink and requested/running/blocked/verdict/superseded\nstate. Transfer an unavailable reviewer once to an eligible fallback; otherwise record\nBLOCKED. A new head invalidates the old verdict; pending, acknowledgments and silence\nare not PASS. Preserve a still-valid independent review without a duplicate request.\n\nHosted smoke/verification uses **https://verdantgrowdiary.com** only. Keep\nE2E_BASE_URL and E2E_GROW_1_PLANT_URL there. Before a smoke write, verify the\ndisposable test account owns the fixture grow and its selected tent/plant;\ntag every saved grow record `[smoke <timestamp>]`. Never write customer data or\nuse the KEEP account. Stop a write if identity, ownership or tagging cannot\nbe verified; report that exact safety gap rather than proposing another host.\nLocal/CI fixtures validate code, not production. Repository integration follows\nthe explicit merge gate in AGENTS.md; it is not production acceptance. No\nPublish, production APPLY, real charge, role/auth change, device control or\nAction Queue operation is authorized here. Existing owner locks remain.\nSee docs/production-only-verification-runbook.md.",
  "Independent acceptance routing: the Coordinator selects an actually available Reviewer seat (A, B, C, or D) for the complete scope under `docs/agents/OWNERSHIP.md` \u00a74.3.\n**Critical Mass is retired from future routing**; preserve historical receipts. Reviewer C, Reviewer D, and QA are active. Holders are named only in the roster.\nExclude every author and repairer even after a task transfer. A shared GitHub identity\nalone does not establish independence: record session, role, contributor exclusions,\nfull 40-character head SHA, complete scope, evidence and verdict.\nThe Merge Steward's gate still requires **all 39 required checks** and an independent\n**PASS at the exact head SHA**, with no P1 or P2. **Graft** retains only its existing\nOWNERSHIP.md low-risk allowlist on work Graft neither authored nor repaired; governance,\nprotected or mixed scopes still need an eligible outside reviewer. Required CI and\nsupplemental evidence, protected-file gates, holds, merge queue and founder-only\nproduction controls remain. Builder and Fixer seats use normal pushes only: no force-push, merge,\nPublish, SQL apply or production Supabase writes. Drafts remain draft.\nThe Merge Steward has no authority over the PR #1971 hold.\nCheck the existing request and receipt before pinging; keep one current review request\nper PR/full head with owner, permalink and requested/running/blocked/verdict/superseded\nstate. Transfer an unavailable reviewer once to an eligible fallback; otherwise record\nBLOCKED. A new head invalidates the old verdict; pending, acknowledgments and silence\nare not PASS. Preserve a still-valid independent review without a duplicate request.",
];

/** The coverage field becomes mandatory in the 2026-09-28.3 constitution. */
function requiresHandoffAck(version) {
  if (!version) return false;
  const [date, revision] = version.split(".");
  return date > "2026-09-28" || (date === "2026-09-28" && Number(revision) >= 3);
}

/** Dates sort lexically; revisions compare numerically without integer rounding. */
function versionAdvanced(version, baseVersion) {
  const [date, revision] = version.split(".");
  const [baseDate, baseRevision] = baseVersion.split(".");
  return date > baseDate || (date === baseDate && BigInt(revision) > BigInt(baseRevision));
}

/**
 * Content with the version line removed, so "did the rules change?" is asked
 * independently of "did the version change?". Without this the two questions answer each
 * other and the check is circular.
 */
function normalize(text) {
  return text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .filter((line) => !VERSION_RE.test(line))
    .join("\n")
    .trim();
}

/** Return the body between GEMINI's constitution markers, excluding the marker lines. */
function embeddedGeminiCore(text) {
  const begin = text.indexOf(CORE_BEGIN);
  const end = text.indexOf(CORE_END);
  if (begin === -1 || end === -1 || end <= begin) return null;

  const beginLineEnd = text.indexOf("\n", begin);
  if (beginLineEnd === -1 || beginLineEnd >= end) return null;

  return text.slice(beginLineEnd + 1, end).trim();
}

// ---------------------------------------------------------------- PARITY

const head = new Map();

for (const path of ALL) {
  if (!existsSync(path)) {
    problems.push(`${path}: missing — every governance file must exist`);
    continue;
  }
  const text = readFileSync(path, "utf8");
  const version = versionIn(text);
  if (!version) {
    problems.push(`${path}: no "Sentinel-Version: YYYY-MM-DD.N" line found`);
    continue;
  }
  head.set(path, { text, version });
}

const canonicalVersion = head.get(CANONICAL)?.version ?? null;

if (canonicalVersion) {
  for (const path of MIRRORS) {
    const entry = head.get(path);
    if (entry && entry.version !== canonicalVersion) {
      problems.push(
        `${path}: Sentinel-Version ${entry.version} does not match ${CANONICAL} ${canonicalVersion}`,
      );
    }
  }
}

// GEMINI.md must embed the full constitution. Replacing it with "see AGENTS.md" would
// silently leave Gemini with no durable context, because it cannot follow the link.
const geminiText = head.get("GEMINI.md")?.text ?? "";
if (geminiText) {
  const embeddedCore = embeddedGeminiCore(geminiText);
  if (!embeddedCore) {
    problems.push(
      "GEMINI.md: embedded SENTINEL-CORE block is missing. Gemini cannot follow a link " +
        "to AGENTS.md, so the full constitution must stay inline between the markers.",
    );
  } else if (normalize(embeddedCore) !== normalize(composedGeminiCore())) {
    problems.push(
      "GEMINI.md: embedded SENTINEL-CORE differs from AGENTS.md. Keep the full " +
        "universal constitution byte-equivalent (except line endings).",
    );
  }
}

for (const path of nestedInstructionFiles()) {
  const text = readFileSync(path, "utf8");
  if (isNestedClaudeBridge(path)) {
    if (!nestedClaudeBridgeOk(text)) {
      problems.push(
        `${path}: nested CLAUDE.md must be exactly "@AGENTS.md" (optional trailing newline)`,
      );
    }
    continue;
  }
  const version = versionIn(text);
  if (!version) {
    problems.push(`${path}: no "Sentinel-Version: YYYY-MM-DD.N" line found`);
    continue;
  }
  if (canonicalVersion && version !== canonicalVersion) {
    problems.push(
      `${path}: Sentinel-Version ${version} does not match ${CANONICAL} ${canonicalVersion}`,
    );
  }
}

for (const path of existingConstitutionDocs()) {
  const text = readFileSync(path, "utf8");
  const version = versionIn(text);
  if (!version) {
    problems.push(`${path}: no "Sentinel-Version: YYYY-MM-DD.N" line found`);
    continue;
  }
  if (canonicalVersion && version !== canonicalVersion) {
    problems.push(
      `${path}: Sentinel-Version ${version} does not match ${CANONICAL} ${canonicalVersion}`,
    );
  }
}

// The owner requires the full visible startup block in the canonical constitution and
// every detailed role file. A reference to the gate is not enough for disconnected
// agents that receive only their role prompt.
const requiredStartupGate = requiresHandoffAck(canonicalVersion)
  ? REQUIRED_COVERAGE_STARTUP_GATE
  : REQUIRED_STARTUP_GATE;
for (const path of [CANONICAL, ...ROLE_FILES]) {
  const text = head.get(path)?.text.replace(/\r\n/g, "\n") ?? "";
  if (text && !text.includes(requiredStartupGate)) {
    problems.push(`${path}: exact mandatory SENTINEL_ACK startup gate is missing`);
  }
}

if (requiresSharedBlock(canonicalVersion)) {
  const blockPath = "docs/agents/SENTINEL_BLOCK.md";
  if (!existsSync(blockPath)) {
    problems.push(
      `${blockPath}: missing. The routing and smoke rules live in this one file; ` +
        "governance files only point at it.",
    );
  } else {
    const blockText = readFileSync(blockPath, "utf8").replace(/\r\n/g, "\n");
    const blockVersion = versionIn(blockText);
    if (blockVersion !== canonicalVersion) {
      problems.push(
        `${blockPath}: Sentinel-Version ${blockVersion ?? "missing"} does not match ` +
          `${CANONICAL} ${canonicalVersion}`,
      );
    }
    const blockProse = normalizeWhitespace(operativeProse(blockText));
    for (const pin of SENTINEL_BLOCK_PINS) {
      if (!blockProse.includes(normalizeWhitespace(pin))) {
        problems.push(
          `${blockPath}: a moved copy is missing from operative prose ` +
            `(${JSON.stringify(pin.slice(0, 80))}). A copy inside a comment, fence, or ` +
            "blockquote does not count.",
        );
      }
    }
  }
  if (!existsSync("docs/agents/START_HERE.md")) {
    problems.push("docs/agents/START_HERE.md: missing start page");
  }
  for (const path of ALL) {
    const text = head.get(path)?.text.replace(/\r\n/g, "\n") ?? "";
    if (!text) continue;
    const prose = normalizeWhitespace(operativeProse(text));
    for (const pointer of SHARED_POINTERS) {
      if (!prose.includes(normalizeWhitespace(pointer))) {
        problems.push(
          `${path}: missing shared pointer in operative prose ${JSON.stringify(pointer)}. ` +
            "A copy inside a comment, fence, or blockquote does not count.",
        );
      }
    }
  }
}

const claudeText = head.get("CLAUDE.md")?.text.replace(/\r\n/g, "\n") ?? "";
if (claudeText && !claudeText.startsWith(CLAUDE_IMPORTS)) {
  problems.push(
    "CLAUDE.md: the first two lines must import AGENTS.md and the Claude role in that " + "order",
  );
}

/**
 * Markdown with fenced code blocks and inline code spans removed. Claude Code does not
 * evaluate imports inside code spans and blocks, so a backticked mention of the import
 * token — the natural way to write ABOUT the syntax — is legal and must not be flagged.
 */
function stripCodeSpans(text) {
  return text.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
}

/**
 * The import token in either spelling Claude Code would resolve from the repo root.
 * Claude Code resolves @-imports INLINE in prose as well as on standalone lines
 * ("See @README for project overview" is its documented example), so this must not be
 * anchored to line boundaries.
 */
const CURRENT_STATE_IMPORT_RE = /@(?:\.\/)?docs\/agents\/CURRENT_STATE\.md\b/;

// startsWith alone would accept the CURRENT_STATE import re-added as a third line, later
// in the file, or inline inside a sentence — the required prefix still holds in every
// case, while the ~27,400-token automatic import silently returns. Reject the import
// token anywhere outside code spans; the on-demand read (asserted below) replaced it.
if (claudeText && CURRENT_STATE_IMPORT_RE.test(stripCodeSpans(claudeText))) {
  problems.push(
    "CLAUDE.md: @docs/agents/CURRENT_STATE.md must not be imported automatically. The " +
      "import was replaced by an on-demand read (#1094); remove the @ token wherever it " +
      "appears — standalone, appended after the required two-line prefix, or inline in " +
      "prose. Only a code-span mention (backticks) is exempt, matching what Claude Code " +
      "itself does not evaluate",
  );
}

// CURRENT_STATE.md is read on demand rather than imported, so these written imperatives
// are the only thing keeping operating state in front of an agent. Nothing else in the
// governance set carries branch, production, migration, blocker or assignment facts.
// Each is required verbatim; an incidental mention of the pathname is not a substitute.
if (claudeText) {
  const claudeNormalized = normalizeWhitespace(operativeProse(claudeText));
  const statePins = [
    ["pre-ack read instruction", CLAUDE_STATE_READ_INSTRUCTION],
    ["startup step-1 read", CLAUDE_STATE_READ_STEP],
  ];
  for (const [label, pin] of statePins) {
    if (!claudeNormalized.includes(normalizeWhitespace(pin))) {
      problems.push(
        `CLAUDE.md: exact ${label} for docs/agents/CURRENT_STATE.md is missing. The file ` +
          "is not imported (too large), so this imperative is the only path to operating " +
          "state; an incidental mention of the pathname does not satisfy it, and neither " +
          "does a copy inside a fenced code block or blockquote",
      );
    }
  }
}

if (!existsSync("docs/agents/CURRENT_STATE.md")) {
  problems.push("docs/agents/CURRENT_STATE.md: missing changing shift report");
}

if (requiresHandoffAck(canonicalVersion) && !existsSync("docs/agents/HANDOFF_LOG.md")) {
  problems.push("docs/agents/HANDOFF_LOG.md: missing task coverage log");
}

if (!existsSync(LEGACY_ARCHIVE)) {
  problems.push(`${LEGACY_ARCHIVE}: missing legacy prompt archive`);
} else {
  const archiveText = readFileSync(LEGACY_ARCHIVE, "utf8").replace(/\r\n/g, "\n");
  if (!archiveText.startsWith(LEGACY_HEADER)) {
    problems.push(`${LEGACY_ARCHIVE}: required inactive-instructions header is missing`);
  }
}

// ------------------------------------------------------------------ BUMP

/**
 * Explicit base first, then the merge-base with an integration branch.
 *
 * The explicit value falls through rather than being fatal: CI supplies it from event
 * payloads that are empty on some triggers and all-zeros for a new branch, and a bogus
 * base should degrade to the default rather than fail a PR for a reason unrelated to
 * governance.
 */
function resolveBase() {
  const explicit = process.env.SENTINEL_BASE_SHA || process.argv[2];
  const candidates = [
    ...(explicit ? [explicit] : []),
    "origin/main",
    "origin/verdant-grow-diary",
    "main",
  ];

  for (const ref of candidates) {
    try {
      const sha = execFileSync("git", ["merge-base", "HEAD", ref], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
      if (sha) return { ref, sha };
    } catch {
      // try the next candidate
    }
  }
  return null;
}

/** File content at a revision, or null when the file did not exist there. */
function contentAt(sha, path) {
  try {
    return execFileSync("git", ["show", `${sha}:${path}`], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return null;
  }
}

const base = resolveBase();

if (!base) {
  const message =
    "BUMP check NOT_MEASURED — no base revision could be resolved. " +
    "Pass one as SENTINEL_BASE_SHA or argv[2].";
  if (process.env.CI) {
    problems.push(
      `${message} In CI this is a failure: an unverifiable guarantee is not reported as met.`,
    );
  } else {
    notes.push(message);
  }
} else {
  // A coordinated downgrade must not restore the legacy gate or remove coverage.
  // Check even version-only edits, which the normalized-content loop skips.
  const baseCanonicalText = contentAt(base.sha, CANONICAL);
  const baseCanonicalVersion = baseCanonicalText === null ? null : versionIn(baseCanonicalText);
  if (
    canonicalVersion &&
    baseCanonicalVersion &&
    canonicalVersion !== baseCanonicalVersion &&
    !versionAdvanced(canonicalVersion, baseCanonicalVersion)
  ) {
    problems.push(
      `${CANONICAL}: Sentinel-Version downgrade from ${baseCanonicalVersion} to ` +
        `${canonicalVersion} is forbidden. The canonical version must increase against ${base.ref}.`,
    );
  }
  let changedFiles = 0;
  for (const path of ALL) {
    const entry = head.get(path);
    if (!entry) continue; // already reported as missing or version-less

    const baseText = contentAt(base.sha, path);
    const baseNormalized = baseText === null ? null : normalize(baseText);
    const headNormalized = normalize(entry.text);

    if (baseNormalized === headNormalized) continue; // rules unchanged
    changedFiles += 1;

    const baseVersion = baseText === null ? null : versionIn(baseText);
    if (baseVersion === entry.version) {
      problems.push(
        `${path}: content changed against ${base.ref} but Sentinel-Version is still ` +
          `${entry.version}. Bump it — and every other governance file, which PARITY ` +
          `then requires, so the GEMINI.md mirror is updated in the same commit.`,
      );
    }
  }
  const nestedGoverned = [
    ...new Set([
      ...nestedInstructionFiles(),
      ...existingConstitutionDocs(),
      ...CONSTITUTION_DOCS.filter((path) => contentAt(base.sha, path) !== null),
      ...instructionFilesAt(base.sha),
    ]),
  ].sort();
  for (const path of nestedGoverned) {
    const headText = existsSync(path) ? readFileSync(path, "utf8") : null;
    const baseText = contentAt(base.sha, path);
    const baseNormalized = baseText === null ? null : normalize(baseText);
    const headNormalized = headText === null ? null : normalize(headText);
    if (baseNormalized === headNormalized) continue;
    changedFiles += 1;
    if (baseCanonicalVersion === canonicalVersion) {
      problems.push(
        `${path}: content changed against ${base.ref} but ${CANONICAL} Sentinel-Version ` +
          `is still ${canonicalVersion}. Bump every governance file, including nested ` +
          "instruction files and the moved constitution docs.",
      );
    }
  }
  if (requiresSharedBlock(canonicalVersion)) {
    for (const path of ["docs/agents/SENTINEL_BLOCK.md", "docs/agents/START_HERE.md"]) {
      if (!existsSync(path)) continue;
      const headText = readFileSync(path, "utf8");
      const baseText = contentAt(base.sha, path);
      if (normalize(headText) === (baseText === null ? null : normalize(baseText))) continue;
      changedFiles += 1;
      if (baseCanonicalVersion === canonicalVersion) {
        problems.push(
          `${path}: content changed against ${base.ref} but ${CANONICAL} Sentinel-Version ` +
            `is still ${canonicalVersion}. Bump every governance file and stamp ` +
            "docs/agents/SENTINEL_BLOCK.md with the same version.",
        );
      }
    }
  }
  notes.push(
    `BUMP checked against ${base.ref} (${base.sha.slice(0, 9)}): ` +
      `${changedFiles} governance file(s) changed.`,
  );
}

// ---------------------------------------------------------------- REPORT

for (const note of notes) console.log(note);

if (problems.length > 0) {
  console.error("\nSentinel-Version check FAILED:\n");
  for (const p of problems) console.error(`  - ${p}`);
  console.error(
    "\nBump the version in every governance file when the universal constitution, status " +
      "vocabulary, startup gate, or operating order changes.",
  );
  process.exit(1);
}

console.log(`Sentinel-Version OK — ${canonicalVersion} across ${ALL.length} governance files.`);
