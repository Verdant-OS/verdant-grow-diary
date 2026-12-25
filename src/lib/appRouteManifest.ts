/**
 * App route manifest — single source of truth for every route *policy*
 * (access, feature, nav) for URLs served by the TanStack file-route tree.
 *
 * Why this exists:
 *   The router used to be reflected in `src/test/pricing.test.ts` via a
 *   hard-coded sorted list. Any new route silently went stale until the next
 *   test run. This manifest is the *expected* set; the test cross-checks it
 *   against mounted paths extracted from `src/routes` (see
 *   `routeManifestSyncHarness`) so drift fails fast in either direction.
 *
 * Hard constraints (Slice P1):
 *   - Pure data + pure helpers. No React, no component imports.
 *   - `access` models routing topology, not billing plans or tiers.
 *   - Capability-gated presentation is represented by the canonical
 *     `requiredFeature` key; raw plan metadata and `requiredTier` stay out.
 *   - Deterministic ordering: entries are sorted by `path` ascending.
 */

import type { FeatureKey } from "@/lib/featureEntitlements";

/**
 * What kind of access gate the App router currently applies to a route.
 *
 *  - `public`    — mounted outside `<RequireAuth>` and renders a real page
 *                  (e.g. `/welcome`, `/pricing`, `/auth`, `*` NotFound).
 *  - `auth`      — mounted inside `<RequireAuth>`; may also declare a
 *                  `requiredFeature` when the router applies a presentation
 *                  capability gate.
 *  - `operator`  — mounted inside `<RequireAuth>` but intended for operator /
 *                  diagnostic use (e.g. `/operator/ecowitt`, `/diagnostics`,
 *                  `/sensors/ecowitt-audit`). Not exposed in normal user nav.
 *  - `internal`  — internal admin/support/audit flows (e.g. `/admin/leads`,
 *                  `/leads`, `/internal/sensor-truth-audit`). Every route
 *                  marked `internal` is mounted in the operator group
 *                  (`src/routes/_app/_operator`), so beyond sign-in it
 *                  requires the server `has_role('operator')` check. The
 *                  `/internal/` URL prefix alone means nothing: root-mounted
 *                  demos such as `/internal/demo-proof-walkthrough` are
 *                  `public` — read each entry's `access`.
 *  - `redirect`  — an alias to another route (e.g. `/login` → `/auth`).
 *                  Carries no page of its own.
 */
export type AppRouteAccess = "public" | "auth" | "operator" | "internal" | "redirect";

export const APP_ROUTE_ACCESS_VALUES: ReadonlyArray<AppRouteAccess> = [
  "public",
  "auth",
  "operator",
  "internal",
  "redirect",
];

export interface AppRouteEntry {
  /** Exact path string as it appears in `App.tsx` (`path="..."`). */
  path: string;
  /** Current routing gate — see `AppRouteAccess`. */
  access: AppRouteAccess;
  /** Canonical presentation capability required by the current router. */
  requiredFeature?: FeatureKey;
  /** Optional short human label. Required when `showInNav` is true. */
  label?: string;
  /** Whether this route is intended for the user-facing primary navigation. */
  showInNav?: boolean;
  /** Optional one-line description for documentation / tooling. */
  description?: string;
}

/**
 * Every route currently mounted in `src/App.tsx`, sorted by `path`.
 *
 * Keep this list in sync with `App.tsx`. The pricing route-list test
 * cross-checks both directions and will fail if they drift.
 */
export const APP_ROUTES: ReadonlyArray<AppRouteEntry> = [
  { path: "*", access: "public", description: "NotFound catch-all." },
  {
    path: "/",
    access: "public",
    description: "Public landing when signed out; authenticated Dashboard when signed in.",
  },
  {
    path: "/.lovable/oauth/consent",
    access: "public",
    description: "Lovable MCP OAuth consent page (public by protocol requirement).",
  },
  {
    path: "/account/preferences",
    access: "auth",
    description: "Grower account preferences.",
  },
  { path: "/action-queue", access: "redirect", description: "→ /actions" },
  { path: "/actions", access: "auth" },
  { path: "/actions/:actionId", access: "auth" },
  { path: "/admin/leads", access: "internal" },
  { path: "/ai-doctor", access: "redirect", description: "→ /doctor" },
  {
    path: "/ai-doctor-readiness-check",
    access: "public",
    description: "Private, no-diagnosis AI Doctor context coverage check.",
  },
  { path: "/alerts", access: "auth" },
  { path: "/alerts/:alertId", access: "auth" },
  { path: "/auth", access: "public" },
  {
    path: "/billing/:plan",
    access: "redirect",
    description: "→ /pricing?plan=<canonical> (legacy billing entry; /pricing owns live checkout).",
  },
  { path: "/breeder-beta", access: "public", description: "Breeder beta landing page." },
  { path: "/breeding", access: "auth", description: "Breeding programs index." },
  { path: "/breeding/:programId", access: "auth", description: "Breeding program detail." },
  {
    path: "/breeding/log/new",
    access: "auth",
    description: "Log a grow-scoped breeding event.",
  },
  { path: "/breeding/new", access: "auth", description: "Create a new breeding program." },
  { path: "/checkout/cancel", access: "public", description: "Checkout cancellation return." },
  { path: "/checkout/success", access: "public", description: "Checkout success return." },
  { path: "/contact", access: "public", description: "Public support contact page." },
  { path: "/creator-beta", access: "public", description: "Creator beta landing page." },
  { path: "/cultivars", access: "public", description: "Public cultivar guides index." },
  {
    path: "/cultivars/:slug",
    access: "public",
    description: "Public per-cultivar guide page (evergreen best-practice content).",
  },
  {
    path: "/customer/guide/oreoz-vs-gelonade-comparison",
    access: "public",
    description:
      "ID-free, noindex Next Door Cannabis comparison guide (static education; no Operator data).",
  },
  { path: "/daily-check", access: "auth" },
  {
    path: "/dashboard",
    access: "auth",
    description: "Authenticated Dashboard alias; preserves optional growId scope.",
  },
  { path: "/demo", access: "redirect", description: "→ /" },
  {
    path: "/demo/one-tent-live-proof",
    access: "operator",
    description: "Legacy operator one-tent live proof page.",
  },
  { path: "/diagnostics", access: "operator" },
  {
    path: "/diagnostics-lighting-measurement",
    access: "operator",
    description:
      "Operator diagnostics: measurement readiness for the two lighting launch guides (technical readout, GA4/GSC verified stamps, PDF export).",
  },
  {
    path: "/diagnostics-seo-artifacts",
    access: "operator",
    description:
      "Operator diagnostics: whether seo-manifest.json and generated static route documents exist in the current build output.",
  },
  {
    path: "/diagnostics/quicklog",
    access: "operator",
    description:
      "Operator diagnostics: Quick Log manual-save health — server parse results, diary mirror links, dual-timestamp parity, private-helper access probes, and a diary↔grow-event consistency check.",
  },
  {
    path: "/diary/environment-summary",
    access: "auth",
    description: "Environment summary report (diary).",
  },
  {
    path: "/diary/pheno-expression-comparison",
    access: "auth",
    description:
      "Read-only comparison of the grower's RLS-scoped Oreoz and Gelonade phenotype records.",
  },
  {
    path: "/diary/strains/:slug",
    access: "auth",
    requiredFeature: "pheno_tracker",
    description:
      "Editable Oreoz or Gelonade phenotype diary profile backed by owner-scoped Pheno Tracker records.",
  },
  {
    path: "/docs/mcp-api",
    access: "public",
    description: "Public MCP API reference documentation.",
  },
  { path: "/doctor", access: "auth" },
  { path: "/doctor/sessions", access: "auth" },
  { path: "/doctor/sessions/:sessionId", access: "auth" },
  { path: "/features", access: "redirect", description: "→ /" },
  { path: "/feedback", access: "public", description: "Public support feedback page." },
  {
    path: "/founder",
    access: "redirect",
    description: "→ /pricing. Founder Lifetime is no longer sold.",
  },
  {
    path: "/genetics",
    access: "auth",
    label: "Genetics",
    showInNav: true,
    description:
      "Genetics Library: accessions, propagation batches, screening/quarantine evidence, and lineage traceability (owner-scoped, RLS-protected).",
  },
  { path: "/genetics/accessions/:id", access: "auth" },
  { path: "/genetics/batches/:id", access: "auth" },
  { path: "/genetics/health/:kind/:id", access: "auth" },
  { path: "/genetics/trace/:kind/:id", access: "auth" },
  { path: "/glossary", access: "public", description: "Public grower glossary (SEO)." },
  {
    path: "/grow-lineage",
    access: "auth",
    label: "Lineage Repair",
    description:
      "Grower-facing repair tool for reassigning tents to grows (owner-scoped, RLS-protected).",
  },
  { path: "/grow-room", access: "redirect", description: "→ /" },
  { path: "/grows", access: "auth" },
  { path: "/grows/:growId", access: "auth" },
  {
    path: "/grows/:growId/learning",
    access: "auth",
    description: "Post-grow learning report for a specific grow.",
  },
  { path: "/guides", access: "public", description: "Grower guides index." },
  { path: "/guides/:slug", access: "public", description: "Individual grower guide page." },
  {
    path: "/guides/athena-feed-chart-log",
    access: "public",
    description: "Public planned-vs-actual Athena feed log. In-memory only.",
  },
  {
    path: "/guides/cannabis-tissue-culture",
    access: "public",
    description:
      "Cannabis tissue culture stages, common failures and what to record. Public article; stores nothing.",
  },
  {
    path: "/guides/grow-stage-care-guide",
    access: "public",
    description: "Searchable grow-stage care guide with checklists.",
  },
  {
    path: "/guides/isolate-male-cannabis-plant",
    access: "public",
    description:
      "Identify and isolate a male cannabis plant before pollen spreads. Public article; stores nothing.",
  },
  {
    path: "/guides/steady-climate-multiple-grow-tents",
    access: "public",
    description:
      "Keep a steady climate across multiple grow tents in one room. Public article; stores nothing.",
  },
  {
    path: "/guides/still-air-box-vs-flow-hood",
    access: "public",
    description:
      "Still air box vs laminar flow hood for clean tissue-culture work. Public article; stores nothing.",
  },
  { path: "/hardware-integrations", access: "public" },
  { path: "/health", access: "auth", description: "Authenticated app health page." },
  { path: "/help", access: "public", description: "Public help center home." },
  {
    path: "/help/:section",
    access: "public",
    description: "Public help section hub or topic page. Unknown slugs are not found.",
  },
  {
    path: "/how-ai-doctor-works",
    access: "public",
    description: "Public AI Doctor safety and workflow explainer.",
  },
  { path: "/ingest-inspector", access: "operator" },
  {
    path: "/internal/ai-doctor-confidence-audit",
    access: "internal",
    description: "AI Doctor confidence internal static audit.",
  },
  {
    path: "/internal/ai-doctor-phase1-preview",
    access: "internal",
    description: "Static Phase 1 view model preview.",
  },
  {
    path: "/internal/contextual-pheno-comparison-demo",
    access: "public",
    description:
      "Read-only Contextual Pheno Comparison v0.1 demo (fixture data only; mounted outside AppShell, unlinked / hidden by URL — no private data).",
  },
  {
    path: "/internal/demo-proof-walkthrough",
    access: "public",
    description:
      "Read-only walkthrough of the V0 One-Tent Loop proof path (fixture-only presenter; mounted outside AppShell, unlinked / hidden by URL — no private data).",
  },
  {
    path: "/internal/one-tent-loop-proof",
    access: "internal",
    description: "One-tent loop internal proof checklist.",
  },
  {
    path: "/internal/pheno-hunt-demo",
    access: "public",
    description:
      "Read-only full pheno-hunt demo (pack → triage → keepers → clones → crosses → family tree; fixture data only; mounted outside AppShell, unlinked / hidden by URL — no private data).",
  },
  {
    path: "/internal/sensor-truth-audit",
    access: "internal",
    description: "Sensor truth internal static audit.",
  },
  {
    path: "/invite",
    access: "auth",
    description: "Authenticated PII-free grower referral surface.",
  },
  { path: "/leads", access: "internal" },
  { path: "/login", access: "redirect", description: "→ /auth" },
  { path: "/logs", access: "redirect", description: "→ /timeline" },
  {
    path: "/onboarding",
    access: "auth",
    description: "Post-sign-in start-screen choice (diary-first default).",
  },
  {
    path: "/one-tent-loop-proof",
    access: "operator",
    description: "Operator-only One-Tent Loop proof surface.",
  },
  {
    path: "/operator/ai-doctor-phase1",
    access: "operator",
    description: "Operator AI Doctor Phase 1 results page.",
  },
  {
    path: "/operator/billing-entitlement-resolution",
    access: "operator",
    description: "Operator billing entitlement resolution audit (read-only).",
  },
  {
    path: "/operator/billing-subscription-updates",
    access: "operator",
    description: "Operator billing subscription update audit (read-only).",
  },
  {
    path: "/operator/credits-audit",
    access: "operator",
    description: "Operator AI-credit grants/spends audit (read-only).",
  },
  {
    path: "/operator/demo-preview",
    access: "operator",
    description: "Operator demo preview (read-only).",
  },
  { path: "/operator/ecowitt", access: "operator", description: "Cloud Canary preview." },
  {
    path: "/operator/ecowitt-bridge-debug",
    access: "operator",
    description: "EcoWitt bridge debug (read-only).",
  },
  {
    path: "/operator/ecowitt-bridge-status",
    access: "operator",
    description: "EcoWitt bridge status (read-only).",
  },
  {
    path: "/operator/ecowitt-live-bringup",
    access: "operator",
    description: "EcoWitt live bring-up tooling (read-only).",
  },
  {
    path: "/operator/ecowitt-tent-preview",
    access: "operator",
    description: "EcoWitt per-tent preview (read-only).",
  },
  {
    path: "/operator/edge-alerts",
    access: "operator",
    description:
      "Operator edge-function alert breach state — live evaluation plus cooldown dispatch history (read-only).",
  },
  {
    path: "/operator/edge-metrics",
    access: "operator",
    description: "Operator edge-function metric trend charts (read-only).",
  },
  {
    path: "/operator/mode",
    access: "operator",
    description: "Operator Mode landing surface.",
  },
  {
    path: "/operator/one-tent-live-proof",
    access: "operator",
    description: "Operator one-tent live proof page.",
  },
  {
    path: "/operator/one-tent-loop-smoke-test",
    access: "operator",
    description: "Operator one-tent loop smoke test (read-only).",
  },
  {
    path: "/operator/one-tent-proof-record",
    access: "operator",
    description: "One-tent proof record export.",
  },
  {
    path: "/operator/paddle-processing-audit",
    access: "operator",
    description: "Operator Paddle processing audit (read-only).",
  },
  {
    path: "/operator/post-grow-reflection-dry-run",
    access: "operator",
    description: "Post-Grow Reflection dry-run diagnostics panel (read-only).",
  },
  {
    path: "/operator/release-readiness",
    access: "operator",
    description:
      "Read-only release readiness / validation status snapshot (static/manual, no live CI feed).",
  },
  {
    path: "/operator/schema-audit",
    access: "operator",
    description: "Operator required-migration and critical-table audit (read-only).",
  },
  {
    path: "/operator/subscriber-growth",
    access: "operator",
    description:
      "Operator subscriber-growth goal snapshot from authoritative billing counts (read-only).",
  },
  {
    path: "/operator/support-inbox",
    access: "operator",
    description:
      "Operator support inbox; original submissions are read-only, while review status and internal notes are editable.",
  },
  {
    path: "/partners/csv-preview",
    access: "public",
    description: "Read-only partner explainer for the browser-local CSV sensor preview.",
  },
  {
    path: "/pheno-comparison",
    access: "public",
    description:
      "Read-only Pheno Comparison preview (sample data, mounted outside AppShell — no grows read, no write chrome). Like every route it sits inside the root AuthProvider/GrowsProvider.",
  },
  {
    path: "/pheno-expression-showcase",
    access: "public",
    description: "Fixture-only public pheno expression showcase.",
  },
  {
    path: "/pheno-hunts",
    access: "auth",
    requiredFeature: "pheno_tracker",
    description: "Pheno hunts index (the grower's own hunts).",
  },
  {
    path: "/pheno-hunts/:id/compare",
    access: "public",
    description: "Read-only per-hunt comparison with graceful unauthenticated state.",
  },
  {
    path: "/pheno-hunts/:id/keepers",
    access: "auth",
    requiredFeature: "pheno_tracker",
    description: "Pheno keeper selection.",
  },
  {
    path: "/pheno-hunts/:id/showcase",
    access: "public",
    description:
      "Read-only per-hunt showcase (pack, contenders, fight, cure, family tree) with graceful demo fallback.",
  },
  {
    path: "/pheno-hunts/:id/workspace",
    access: "auth",
    requiredFeature: "pheno_tracker",
    description: "Pheno hunt workspace.",
  },
  {
    path: "/pheno-hunts/new",
    access: "auth",
    requiredFeature: "pheno_tracker",
    description: "New pheno hunt entry.",
  },
  {
    path: "/phone-test-report",
    access: "public",
    description: "Copy-only Week 1 phone-test checklist; no stored reports or grow data access.",
  },
  { path: "/pi-ingest-status", access: "operator" },
  { path: "/plants", access: "auth" },
  { path: "/plants/:id", access: "auth" },
  { path: "/pricing", access: "public" },
  { path: "/privacy", access: "public", description: "Privacy policy." },
  { path: "/privacy-policy", access: "redirect", description: "→ /privacy" },
  {
    path: "/quick-log",
    access: "public",
    description:
      "Public 30-second Quick Log starter (local draft on this device only; routes to signup with allow-listed UTM attribution).",
  },
  { path: "/refund", access: "public", description: "Refund policy page." },
  { path: "/refund-policy", access: "redirect", description: "→ /refund" },
  { path: "/refunds", access: "redirect", description: "→ /refund" },
  { path: "/register", access: "redirect", description: "→ /auth" },
  { path: "/reports", access: "auth" },
  {
    path: "/reports/diary-range",
    access: "auth",
    description: "Date-range diary report (Print / Save PDF).",
  },
  { path: "/reports/post-grow/:growId", access: "auth", description: "Post-grow learning report." },
  { path: "/reset-password", access: "public", description: "Password reset landing page." },
  { path: "/sensors", access: "auth" },
  {
    path: "/sensors/csv-preview",
    access: "public",
    description: "Browser-local CSV/TSV sensor preview with no upload or persistence.",
  },
  { path: "/sensors/ecowitt-audit", access: "operator" },
  { path: "/sensors/ingest-normalizer", access: "operator" },
  { path: "/settings", access: "auth" },
  {
    path: "/settings/agent-integrations",
    access: "auth",
    description: "Authenticated agent integrations settings.",
  },
  {
    path: "/settings/analytics",
    access: "auth",
    description: "Browser-local analytics consent grant/revoke (grow data never sent).",
  },
  { path: "/signup", access: "redirect", description: "→ /auth" },
  {
    path: "/start-room",
    access: "auth",
    description:
      "Guided first-session path: grow → tent → plant with guaranteed grow_id binding for Quick Log.",
  },
  { path: "/strains", access: "redirect", description: "→ /cultivars" },
  { path: "/strains/:slug", access: "redirect", description: "→ /cultivars/:slug" },
  { path: "/tasks", access: "redirect", description: "→ /actions" },
  { path: "/tents", access: "auth" },
  { path: "/tents/:id", access: "auth" },
  { path: "/terms", access: "public", description: "Terms of service." },
  { path: "/terms-of-service", access: "redirect", description: "→ /terms" },
  { path: "/timeline", access: "auth" },
  {
    path: "/tools/blueprint-targets",
    access: "public",
    description: "Public per-stage SOP target bands reference (temp, RH, EC, pH, PPFD, DLI).",
  },
  {
    path: "/tools/grow-help-toolkit",
    access: "public",
    description:
      "Local-only nutrient, light-planning, and grow-expense calculators with recipe export.",
  },
  {
    path: "/tools/vpd-calculator",
    access: "public",
    description: "Public manual-input, stage-aware air VPD calculator.",
  },
  {
    path: "/unsubscribe",
    access: "public",
    description: "Public token-validated email unsubscribe flow.",
  },
  {
    path: "/upgrade",
    access: "redirect",
    description: "→ /pricing with allowlisted plan, acquisition, and return intent.",
  },
  {
    path: "/vpd-chart",
    access: "public",
    description: "Public VPD chart by growth stage with a leaf-offset calculator.",
  },
  { path: "/welcome", access: "redirect", description: "→ /" },
];

/** All manifest paths in the manifest's deterministic (path-ascending) order. */
export function getAppRouteManifestPaths(): string[] {
  return APP_ROUTES.map((r) => r.path);
}

/** All manifest paths sorted (alphabetical). Stable for set comparisons. */
export function getAppRouteManifestPathsSorted(): string[] {
  return [...getAppRouteManifestPaths()].sort();
}

/** Filter helper — useful for future nav/access work, no React inside. */
export function getRoutesByAccess(access: AppRouteAccess): ReadonlyArray<AppRouteEntry> {
  return APP_ROUTES.filter((r) => r.access === access);
}

/**
 * Pure invariant check. Returns the list of duplicate paths (empty if the
 * manifest is well-formed). Callers can `expect(...).toEqual([])` in tests
 * and skip wiring custom error throwers.
 */
export function findDuplicateAppRoutePaths(): string[] {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const r of APP_ROUTES) {
    if (seen.has(r.path)) dupes.add(r.path);
    seen.add(r.path);
  }
  return [...dupes].sort();
}

/**
 * Throws if the manifest has duplicate paths. Provided for callers that
 * prefer fail-fast semantics over array-based assertions.
 */
export function assertUniqueAppRouteManifestPaths(): void {
  const dupes = findDuplicateAppRoutePaths();
  if (dupes.length > 0) {
    throw new Error(`[appRouteManifest] Duplicate route path(s): ${dupes.join(", ")}`);
  }
}
