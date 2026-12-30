// Runtime browser census for Verdant's grower surfaces, including the
// completed Claude Daily Check, pricing, credit-pack, and Pheno work.
//
// SAFETY:
// - Runs only in the chromium-mocked project.
// - Uses either no session or a clearly fake session.
// - Intercepts every Supabase auth, REST, storage, and edge-function request
//   from the primary page and any popup it opens.
// - Blocks every unapproved mutation and external fetch.
// - Never submits a form, invokes AI, uploads a file, changes billing, writes
//   Action Queue state, ingests sensor data, or controls a device.
// - Exercises Claude-finished surfaces without reviving superseded branches.
import {
  expect,
  test,
  type BrowserContext,
  type ElementHandle,
  type Locator,
  type Page,
} from "@playwright/test";
import { APP_ROUTES } from "../src/lib/appRouteManifest";
import { ANALYTICS_CONSENT_STORAGE_KEY } from "../src/lib/analyticsConsent";
import { dashboardPath } from "../src/lib/routes";
import {
  AUTHENTICATED_CORE_CENSUS_ROUTES,
  AUTHENTICATED_CORE_CENSUS_BATCHES,
  PUBLIC_CORE_CENSUS_BATCHES,
  classifyLink,
  expectedCensusNavigationPath,
  fallbackSelectExerciseFailureIsFatal,
  isReadOnlyEdgeFunction,
  isReadOnlyRpc,
  isSafelyFillableFieldType,
  placeholderValueForField,
  selectAvailableAlternativeValue,
  visibleLinkByHrefSelector,
  type CoreCensusRoute,
  type LinkClassification,
} from "./lib/coreLinkFormCensus";

const MOCKED_PROJECT = "chromium-mocked";
// The census preserves exact hrefs before revisiting them. Keep the browser
// clock stable so date-derived report links cannot change at midnight midway
// through the exhaustive authenticated lane.
const CORE_CENSUS_FIXED_TIME = "2026-08-11T12:00:00.000Z";
const APP_ORIGIN = new URL(process.env.E2E_BASE_URL?.trim() || "http://localhost:5173").origin;
// The exhaustive authenticated lane cold-boots the Vite-served app hundreds of
// times. Late-lane boots can exceed 15 seconds on hosted runners even when the
// route renders correctly; keep readiness bounded without dropping assertions.
const APP_SHELL_READY_TIMEOUT_MS = 30_000;
const PROJECT_REF = "knkwiiywfkbqznbxwqfh";
const SESSION_KEY = `sb-${PROJECT_REF}-auth-token`;
const USER_ID = "99999999-9999-4999-8999-999999999999";
const GROW_ID = "11111111-1111-4111-8111-111111111111";
const REPORT_GROW_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const TENT_ID = "22222222-2222-4222-8222-222222222222";
const PLANT_ID = "33333333-3333-4333-8333-333333333333";
const SECOND_PLANT_ID = "66666666-6666-4666-8666-666666666666";
const PHENO_HUNT_ID = "55555555-5555-4555-8555-555555555555";
const ACTION_ID = "77777777-7777-4777-8777-777777777777";
const ALERT_ID = "88888888-8888-4888-8888-888888888888";
const BREEDING_PROGRAM_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const AI_SESSION_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ACCESSION_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const BATCH_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const LEARNING_ACTION_ID = "ffffffff-ffff-4fff-8fff-ffffffffffff";
const SCREENING_RESULT_ID = "abababab-abab-4bab-8bab-abababababab";
const MANIFEST_PATTERNS = APP_ROUTES.map((route) => route.path);
const CURRENT_AGREEMENTS = [
  { agreement_type: "terms", version: "2026-07-13" },
  { agreement_type: "privacy", version: "2026-07-13" },
];

const FAKE_USER = {
  id: USER_ID,
  aud: "authenticated",
  role: "authenticated",
  email: "core-census@example.invalid",
  email_confirmed_at: "2020-01-01T00:00:00.000Z",
  confirmed_at: "2020-01-01T00:00:00.000Z",
  identities: [],
  user_metadata: {
    display_name: "Verdant Census Grower",
    email_verified: true,
    onboarding_completed: true,
  },
};

const GROW = {
  id: GROW_ID,
  user_id: USER_ID,
  name: "Core Census Grow",
  grow_type: "tent",
  stage: "vegetative",
  notes: "Mocked browser fixture. Not live cultivation data.",
  started_at: "2026-07-01T00:00:00.000Z",
  created_at: "2026-07-01T00:00:00.000Z",
  updated_at: "2026-07-01T00:00:00.000Z",
  is_archived: false,
};

const REPORT_GROW = {
  ...GROW,
  id: REPORT_GROW_ID,
  name: "Core Census Completed Grow",
  stage: "harvest",
  notes: "Dedicated mocked report fixture. Not live cultivation data.",
  is_archived: true,
};

const TENT = {
  id: TENT_ID,
  user_id: USER_ID,
  grow_id: GROW_ID,
  name: "Core Census Tent",
  brand: null,
  size: "4x4",
  stage: "vegetative",
  light_on: true,
  light_schedule: "18/6",
  light_wattage: 480,
  is_archived: false,
  created_at: "2026-07-01T00:00:00.000Z",
};

const PLANT = {
  id: PLANT_ID,
  user_id: USER_ID,
  grow_id: GROW_ID,
  tent_id: TENT_ID,
  name: "Core Census Plant",
  strain: "Sour Stomper",
  stage: "vegetative",
  started_at: "2026-07-01T00:00:00.000Z",
  health: "healthy",
  plant_type: "autoflower",
  photo_url: null,
  last_note: "Mocked fixture note.",
  is_archived: false,
  medium: "soil",
  pot_size: "3 gal",
  pheno_hunt_id: PHENO_HUNT_ID,
  candidate_label: "SS #1",
  candidate_number: 1,
};

const SECOND_PLANT = {
  ...PLANT,
  id: SECOND_PLANT_ID,
  name: "Core Census Plant Two",
  candidate_label: "SS #2",
  candidate_number: 2,
};

const PHENO_HUNT = {
  id: PHENO_HUNT_ID,
  user_id: USER_ID,
  grow_id: GROW_ID,
  tent_id: TENT_ID,
  name: "Core Census Sour Stomper Hunt",
  notes: "Mocked browser fixture. No live phenotype evidence.",
  evidence_goals: ["structure", "aroma"],
  breeding_objective: [],
  setup_completed_at: "2026-07-02T00:00:00.000Z",
  created_at: "2026-07-01T00:00:00.000Z",
  updated_at: "2026-07-02T00:00:00.000Z",
  plants: [{ count: 2 }],
};

const PROFILE = {
  id: USER_ID,
  user_id: USER_ID,
  display_name: "Verdant Census Grower",
  username: "verdant-census",
  onboarding_completed: true,
  onboarding_completed_at: "2026-07-01T00:00:00.000Z",
  temperature_unit: "fahrenheit",
  created_at: "2026-07-01T00:00:00.000Z",
  updated_at: "2026-07-01T00:00:00.000Z",
};

const DIARY_ENTRY = {
  id: "44444444-4444-4444-8444-444444444444",
  user_id: USER_ID,
  grow_id: GROW_ID,
  tent_id: TENT_ID,
  plant_id: PLANT_ID,
  entry_type: "observation",
  entry_at: "2026-07-26T13:00:00.000Z",
  note: "Mocked observation. Not live cultivation evidence.",
  notes: "Mocked observation. Not live cultivation evidence.",
  details: { event_type: "observation" },
  created_at: "2026-07-26T13:00:00.000Z",
};

const ACTION = {
  id: ACTION_ID,
  user_id: USER_ID,
  grow_id: GROW_ID,
  tent_id: TENT_ID,
  plant_id: PLANT_ID,
  source: "ai_doctor",
  action_type: "observation_followup",
  target_metric: null,
  target_device: null,
  suggested_change: "Recheck canopy conditions before making any adjustment",
  reason: `[session:${AI_SESSION_ID}] Mocked AI Doctor follow-up with no sensor snapshot.`,
  risk_level: "low",
  status: "pending_approval",
  approved_at: null,
  rejected_at: null,
  completed_at: null,
  originating_timeline_events: [],
  created_at: "2026-07-18T12:00:00.000Z",
  updated_at: "2026-07-18T12:00:00.000Z",
};

const LEARNING_ACTION = {
  ...ACTION,
  id: LEARNING_ACTION_ID,
  source: "manual",
  action_type: "environment_review",
  suggested_change: "Keep the environment stable and record the observed response",
  reason: "Mocked completed action for the grow learning census.",
  status: "completed",
  completed_at: "2026-07-20T12:00:00.000Z",
  updated_at: "2026-07-20T12:00:00.000Z",
};

const ALERT = {
  id: ALERT_ID,
  user_id: USER_ID,
  grow_id: GROW_ID,
  tent_id: TENT_ID,
  plant_id: PLANT_ID,
  source: "environment_alerts",
  severity: "watch",
  metric: "vpd",
  title: "Mocked VPD review",
  reason: "Mocked browser fixture; verify context before acting.",
  status: "open",
  first_seen_at: "2026-07-18T12:00:00.000Z",
  last_seen_at: "2026-07-18T12:00:00.000Z",
  acknowledged_at: null,
  resolved_at: null,
  created_at: "2026-07-18T12:00:00.000Z",
  updated_at: "2026-07-18T12:00:00.000Z",
  originating_timeline_events: [],
};

const AI_SESSION = {
  id: AI_SESSION_ID,
  user_id: USER_ID,
  created_at: "2026-07-18T12:00:00.000Z",
  plant_id: PLANT_ID,
  tent_id: TENT_ID,
  grow_id: GROW_ID,
  question: "What should I verify next?",
  diagnosis: {
    summary: "Verify environmental context before changing the crop plan.",
    likelyIssue: "Not enough evidence for a diagnosis",
    confidence: 0.35,
    evidence: ["Grower observation only"],
    missingInformation: ["Calibrated canopy temperature", "Verified relative humidity"],
    possibleCauses: ["Normal short-term variation"],
    immediateAction: "Collect another calibrated observation.",
    whatNotToDo: ["Do not change irrigation or nutrients from this single observation."],
    followUp24h: {
      summary: "Compare a second observation at the same point in the light cycle.",
      checklist: ["Capture calibrated canopy temperature and relative humidity."],
    },
    recoveryPlan3d: {
      summary: "Keep conditions stable while gathering evidence.",
      checklist: ["Log one comparable observation each day."],
    },
    riskLevel: "low",
    suggestedActions: [],
  },
  raw_confidence: 0.35,
  displayed_confidence: 0.35,
  context_confidence_ceiling: "low",
  suggested_actions: [],
};

const BREEDING_PROGRAM = {
  id: BREEDING_PROGRAM_ID,
  user_id: USER_ID,
  name: "Core Census Breeding Program",
  status: "active",
  sop_version: "v1",
  starting_generation: "P1",
  p1_maternal_label: "Mocked maternal parent",
  p1_paternal_label: "Mocked paternal parent",
  cross_pair_label: "Mocked cross",
  target_traits: ["structure"],
  grow_id: GROW_ID,
  tent_id: TENT_ID,
  current_step_id: null,
  notes: "Mocked browser fixture. No live breeding evidence.",
  created_at: "2026-07-01T00:00:00.000Z",
  updated_at: "2026-07-01T00:00:00.000Z",
};

const ACCESSION = {
  id: ACCESSION_ID,
  user_id: USER_ID,
  source_kind: "seed",
  source_party: "Mocked breeder",
  cultivar_name: "Sour Stomper",
  line_name: null,
  generation: "F1",
  acquisition_date: "2026-07-01",
  known_state: "known",
  archived_at: null,
  created_at: "2026-07-01T00:00:00.000Z",
};

const BATCH = {
  id: BATCH_ID,
  user_id: USER_ID,
  batch_code: "CENSUS-BATCH-1",
  name: "Core Census Batch",
  propagation_method: "seed",
  source_accession_id: ACCESSION_ID,
  mother_plant_id: null,
  origin_unknown: false,
  initial_quantity: 6,
  viable_quantity: 6,
  counts_unknown: false,
  status: "active",
  created_at: "2026-07-01T00:00:00.000Z",
};

const SCREENING_RESULT = {
  id: SCREENING_RESULT_ID,
  user_id: USER_ID,
  subject_type: "accession",
  subject_id: ACCESSION_ID,
  target: "HLVd",
  result: "negative",
  laboratory: "Synthetic census laboratory",
  collected_date: "2026-07-02",
  result_date: "2026-07-03",
  supersedes_id: null,
  recorded_at: "2026-07-03T00:00:00.000Z",
};

const QUARANTINE_EPISODE = {
  id: "acacacac-acac-4cac-8cac-acacacacacac",
  user_id: USER_ID,
  subject_type: "accession",
  subject_id: ACCESSION_ID,
  target: "HLVd intake review",
  status: "released",
  opened_at: "2026-07-01T00:00:00.000Z",
  reopened_at: null,
  closed_at: "2026-07-03T00:00:00.000Z",
  closure_kind: "cleared",
  closure_screening_result_id: SCREENING_RESULT_ID,
};

const BILLING_SUBSCRIPTIONS = ["live", "sandbox"].map((environment) => ({
  user_id: USER_ID,
  paddle_subscription_id: `lifetime_core_census_${environment}`,
  paddle_customer_id: `customer_core_census_${environment}`,
  product_id: "founder_lifetime",
  price_id: "founder_lifetime",
  status: "active",
  current_period_start: "2026-07-01T00:00:00.000Z",
  current_period_end: null,
  cancel_at_period_end: false,
  environment,
  created_at: "2026-07-01T00:00:00.000Z",
  updated_at: "2026-07-01T00:00:00.000Z",
}));

type NetworkAudit = {
  blockedMutations: string[];
  unexpectedExternalFetches: string[];
  mockedReadRequests: number;
};

type RouteReadTrackerState = {
  pending: number;
  lastActivityAt: number;
};

const ROUTE_READ_QUIET_WINDOW_MS = 500;
const trackedRouteReadContexts = new WeakSet<BrowserContext>();

async function installRouteReadTracking(context: BrowserContext) {
  if (trackedRouteReadContexts.has(context)) return;
  trackedRouteReadContexts.add(context);
  await context.addInitScript(() => {
    const scopedWindow = window as typeof window & {
      __verdantCoreCensusRouteReads?: RouteReadTrackerState;
    };
    if (scopedWindow.__verdantCoreCensusRouteReads) return;

    const state: RouteReadTrackerState = { pending: 0, lastActivityAt: performance.now() };
    Object.defineProperty(scopedWindow, "__verdantCoreCensusRouteReads", {
      value: state,
      configurable: false,
      enumerable: false,
      writable: false,
    });
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (...args) => {
      state.pending += 1;
      state.lastActivityAt = performance.now();
      try {
        return await originalFetch(...args);
      } finally {
        state.pending = Math.max(0, state.pending - 1);
        state.lastActivityAt = performance.now();
      }
    };
  });
}

type FieldAudit = {
  route: string;
  name: string;
  type: string;
  exercised: boolean;
  reason?: string;
};

type LinkAudit = {
  sourcePath: string;
  href: string;
  name: string;
  classification: LinkClassification;
};

type RouteAudit = {
  path: string;
  label: string;
  finalPath: string;
  visibleFields: number;
  visibleLinks: number;
};

type LaneReport = {
  lane: "public" | "authenticated";
  routeAudits: RouteAudit[];
  fieldAudits: FieldAudit[];
  linkAudits: LinkAudit[];
  clickedInternalHrefs: string[];
  consoleErrors: string[];
  pageErrors: string[];
  network: NetworkAudit;
};

function rowsForTable(table: string): unknown[] {
  switch (table) {
    case "profiles":
      return [PROFILE];
    case "grows":
      return [GROW, REPORT_GROW];
    case "tents":
      return [TENT];
    case "plants":
      return [PLANT, SECOND_PLANT];
    case "pheno_hunts":
      return [PHENO_HUNT];
    case "diary_entries":
      return [DIARY_ENTRY];
    case "action_queue":
      return [ACTION, LEARNING_ACTION];
    case "action_queue_events":
    case "alert_events":
    case "ai_doctor_session_reviews":
    case "breeding_program_steps":
    case "breeding_step_evidence":
      return [];
    case "genetics_screening_results":
      return [SCREENING_RESULT];
    case "quarantine_episodes":
      return [QUARANTINE_EPISODE];
    case "alerts":
      return [ALERT];
    case "ai_doctor_sessions":
      return [AI_SESSION];
    case "breeding_programs":
      return [BREEDING_PROGRAM];
    case "genetics_accessions":
      return [ACCESSION];
    case "propagation_batches":
      return [BATCH];
    case "user_agreement_acceptances":
      return CURRENT_AGREEMENTS;
    case "billing_subscriptions":
    case "subscriptions":
      return BILLING_SUBSCRIPTIONS;
    default:
      return [];
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function rowsForRestRequest(table: string, url: URL): unknown[] {
  let rows = rowsForTable(table);

  for (const [field, filter] of url.searchParams) {
    if (!rows.some((row) => isRecord(row) && field in row)) continue;

    if (filter.startsWith("eq.")) {
      const requested = filter.slice("eq.".length);
      rows = rows.filter((row) => isRecord(row) && String(row[field]) === requested);
      continue;
    }

    if (filter.startsWith("in.(") && filter.endsWith(")")) {
      const requested = new Set(
        filter
          .slice("in.(".length, -1)
          .split(",")
          .map((value) => value.replace(/^"|"$/g, "")),
      );
      rows = rows.filter((row) => isRecord(row) && requested.has(String(row[field])));
      continue;
    }

    if (filter.startsWith("like.")) {
      const pattern = filter.slice("like.".length);
      const needle = pattern.replaceAll("%", "");
      rows = rows.filter((row) => isRecord(row) && String(row[field]).includes(needle));
      continue;
    }

    if (filter === "is.null") {
      rows = rows.filter((row) => isRecord(row) && row[field] == null);
    }
  }

  return rows;
}

async function seedFakeSession(context: BrowserContext) {
  await context.addInitScript(
    ({ appOrigin, key, user }) => {
      if (location.origin !== appOrigin) return;
      try {
        sessionStorage.setItem(
          key,
          JSON.stringify({
            access_token: "FAKE-ACCESS-TOKEN-NOT-REAL",
            refresh_token: "FAKE-REFRESH-TOKEN-NOT-REAL",
            token_type: "bearer",
            expires_in: 21_600,
            expires_at: Math.floor(Date.now() / 1000) + 21_600,
            user,
          }),
        );
      } catch {
        // Sandboxed frames can intentionally deny storage access. They neither
        // need nor receive the fake authenticated census session.
      }
    },
    { appOrigin: APP_ORIGIN, key: SESSION_KEY, user: FAKE_USER },
  );
}

/**
 * Pre-store a "denied" analytics consent decision for the census contexts.
 *
 * With no stored decision the consent banner legitimately renders on every
 * page (fixed to the bottom viewport edge, z-[100]) and intercepts pointer
 * events over anything beneath it — on the authenticated lane it blocked the
 * sidebar's lowest links for the entire test budget (926 click retries on
 * /account/preferences). The census audits app surfaces, not the consent
 * flow; "denied" keeps the banner away and leaves Google Analytics consent
 * denied. The network fence separately blocks ancillary analytics scripts;
 * this census does not prove analytics consent compliance.
 */
async function seedDeniedAnalyticsConsent(context: BrowserContext) {
  await context.addInitScript(
    ({ appOrigin, key }) => {
      if (location.origin !== appOrigin) return;
      try {
        localStorage.setItem(key, "denied");
      } catch {
        // Sandboxed frames can intentionally deny storage access; they do not
        // render the app shell and need no consent decision.
      }
    },
    { appOrigin: APP_ORIGIN, key: ANALYTICS_CONSENT_STORAGE_KEY },
  );
}

async function installNetworkFence(
  context: BrowserContext,
  signedIn: boolean,
  network: NetworkAudit,
) {
  await installRouteReadTracking(context);
  // Register the broad external fence first. Playwright runs the most recently
  // registered matching route first, so the explicit safe mocks below win.
  await context.route("**/*", async (route, request) => {
    const url = new URL(request.url());
    if (url.origin === APP_ORIGIN) {
      await route.continue();
      return;
    }
    if (!["image", "font", "media"].includes(request.resourceType())) {
      network.unexpectedExternalFetches.push(`${request.method()} ${request.url()}`);
    }
    await route.abort("blockedbyclient");
  });

  // Block this known ancillary script locally. Other methods and URLs must
  // still reach the broad fence and remain visible in its external audit.
  await context.route(
    "https://va.vercel-scripts.com/v1/script.debug.js",
    async (route, request) => {
      if (request.method() === "GET") {
        await route.abort("blockedbyclient");
        return;
      }
      await route.fallback();
    },
  );

  await context.route("https://fonts.googleapis.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/css", body: "" }),
  );
  await context.route("https://fonts.gstatic.com/**", (route) => route.abort("blockedbyclient"));
  await context.route(
    /google-analytics\.com|googletagmanager\.com|doubleclick\.net|posthog\.com|sentry\.io|clarity\.ms/,
    (route) => route.abort("blockedbyclient"),
  );

  await context.route(/\/auth\/v1\//, async (route, request) => {
    network.mockedReadRequests += 1;
    if (/\/user(?:\?|$)/i.test(request.url())) {
      await route.fulfill({
        status: signedIn ? 200 : 401,
        contentType: "application/json",
        body: JSON.stringify(
          signedIn
            ? FAKE_USER
            : { code: "not_authenticated", message: "Synthetic signed-out census" },
        ),
      });
      return;
    }
    if (request.method() !== "GET") {
      network.blockedMutations.push(`${request.method()} ${request.url()}`);
      await route.abort("blockedbyclient");
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });

  await context.route(/\/rest\/v1\//, async (route, request) => {
    const url = new URL(request.url());
    const rpcName = url.pathname.match(/\/rest\/v1\/rpc\/([^/]+)/i)?.[1] ?? "";
    const isRead = request.method() === "GET" || request.method() === "HEAD";
    const isReadRpc = request.method() === "POST" && isReadOnlyRpc(rpcName);
    if (!isRead && !isReadRpc) {
      network.blockedMutations.push(`${request.method()} ${request.url()}`);
      await route.abort("blockedbyclient");
      return;
    }

    network.mockedReadRequests += 1;
    if (rpcName) {
      const body =
        rpcName === "genetics_trace_resolve"
          ? {
              ok: true,
              subject: { kind: "accession", id: ACCESSION_ID },
              direction: "both",
              truncated: false,
              node_count: 1,
              nodes: [
                {
                  key: `accession:${ACCESSION_ID}`,
                  kind: "accession",
                  id: ACCESSION_ID,
                  depth: 0,
                  label: "Core Census Sour Stomper Accession",
                  from: null,
                  edge_type: null,
                  evidence: {
                    state: "negative_scoped",
                    targets: [
                      {
                        target: "HLVd",
                        result: "negative",
                        collected_date: "2026-07-02",
                      },
                    ],
                    open_quarantine: false,
                  },
                  gaps: [],
                },
              ],
              edges: [],
            }
          : rpcName === "has_role"
            ? false
            : [];
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
      return;
    }

    const table = url.pathname.match(/\/rest\/v1\/([^/]+)/i)?.[1] ?? "";
    const rows = rowsForRestRequest(table, url);
    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Content-Range": rows.length > 0 ? `0-${rows.length - 1}/${rows.length}` : "*/0",
      "Preference-Applied": "count=exact",
    };
    if (request.method() === "HEAD") {
      await route.fulfill({ status: 200, headers });
      return;
    }
    const wantsObject = request.headers().accept?.includes("application/vnd.pgrst.object+json");
    await route.fulfill({
      status: 200,
      headers,
      contentType: "application/json",
      body: JSON.stringify(wantsObject ? (rows[0] ?? null) : rows),
    });
  });

  await context.route(/\/storage\/v1\//, async (route, request) => {
    if (!["GET", "HEAD"].includes(request.method())) {
      network.blockedMutations.push(`${request.method()} ${request.url()}`);
      await route.abort("blockedbyclient");
      return;
    }
    network.mockedReadRequests += 1;
    await route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });

  await context.route(/\/functions\/v1\//, async (route, request) => {
    const functionName = new URL(request.url()).pathname.split("/").filter(Boolean).at(-1) ?? "";
    const readLike = isReadOnlyEdgeFunction(functionName);
    if (!readLike) {
      network.blockedMutations.push(`${request.method()} ${request.url()}`);
    } else {
      network.mockedReadRequests += 1;
    }
    const premiumExportAllowed = functionName === "premium-export-entitlement";
    await route.fulfill(
      premiumExportAllowed
        ? {
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              ok: true,
              display_plan_id: "founder_lifetime",
            }),
          }
        : {
            status: 404,
            contentType: "application/json",
            body: JSON.stringify({
              error: "Synthetic census: edge function not invoked",
            }),
          },
    );
  });
}

function installContextErrorAudit(context: BrowserContext, report: LaneReport) {
  context.on("weberror", (webError) => {
    const source = webError.page()?.url() || webError.location().url || "unknown page";
    report.pageErrors.push(`${source}: ${webError.error().message}`);
  });
  context.on("console", (message) => {
    if (message.type() === "error") {
      // The fence deliberately aborts this script. Keep every other resource
      // error, and every unrelated error originating from that same URL.
      if (
        message.location().url === "https://va.vercel-scripts.com/v1/script.debug.js" &&
        /^Failed to load resource: net::ERR_BLOCKED_BY_CLIENT(?:\.Inspector)?$/.test(message.text())
      ) {
        return;
      }
      const source = message.page()?.url() || message.location().url || "unknown page";
      report.consoleErrors.push(`${source}: ${message.text()}`);
    }
  });
}

function normalizeText(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

async function accessibleNameForControl(
  locator: Locator | ElementHandle<SVGElement | HTMLElement>,
): Promise<string> {
  return locator.evaluate((element) => {
    const htmlElement = element as HTMLElement;
    const ariaLabel = htmlElement.getAttribute("aria-label")?.trim();
    if (ariaLabel) return ariaLabel;

    const labelledBy = htmlElement.getAttribute("aria-labelledby");
    if (labelledBy) {
      const text = labelledBy
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent ?? "")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (text) return text;
    }

    if (element instanceof HTMLInputElement && element.labels?.length) {
      const text = Array.from(element.labels)
        .map((label) => label.textContent ?? "")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (text) return text;
    }
    if (element instanceof HTMLTextAreaElement && element.labels?.length) {
      const text = Array.from(element.labels)
        .map((label) => label.textContent ?? "")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (text) return text;
    }
    if (element instanceof HTMLSelectElement && element.labels?.length) {
      const text = Array.from(element.labels)
        .map((label) => label.textContent ?? "")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (text) return text;
    }

    return (
      htmlElement.getAttribute("placeholder")?.trim() ||
      htmlElement.getAttribute("title")?.trim() ||
      ""
    );
  });
}

async function controlType(
  locator: Locator | ElementHandle<SVGElement | HTMLElement>,
): Promise<string> {
  return locator.evaluate((element) => {
    if (element instanceof HTMLInputElement) return element.type || "text";
    if (element instanceof HTMLTextAreaElement) return "textarea";
    if (element instanceof HTMLSelectElement) return "select";
    return element.getAttribute("role") || element.tagName.toLowerCase();
  });
}

// Fill a control and verify the value actually PERSISTED on a connected
// node — a resolving fill() is not persistence: a controlled handler can
// asynchronously normalize, reject, or revert the value afterwards.
async function fillAndVerify(
  target: Locator | ElementHandle<SVGElement | HTMLElement>,
  value: string,
): Promise<boolean> {
  const filled = await target
    .fill(value, { timeout: 5_000 })
    .then(() => true)
    .catch(() => false);
  if (!filled) return false;
  const matchedOnce = await expect
    .poll(
      () =>
        target.evaluate((element) =>
          element.isConnected ? ((element as HTMLInputElement).value ?? null) : null,
        ),
      { timeout: 5_000 },
    )
    .toBe(value)
    .then(() => true)
    .catch(() => false);
  if (!matchedOnce) return false;
  // A first matching sample is not stability — a controlled handler can
  // accept the value synchronously and normalize or revert it a beat later.
  // Re-sample after a settle interval and require the value to have held.
  await new Promise((resolve) => setTimeout(resolve, 250));
  return await target
    .evaluate(
      (element, expected) =>
        element.isConnected && ((element as HTMLInputElement).value ?? null) === expected,
      value,
    )
    .catch(() => false);
}

// Select analog of fillAndVerify: dispatch, poll the connected value, then
// settle re-sample — a first matching sample is not stability.
async function selectAndVerify(
  target: Locator | ElementHandle<SVGElement | HTMLElement>,
  value: string,
): Promise<boolean> {
  const selected = await target
    .selectOption(value, { timeout: 5_000 })
    .then(() => true)
    .catch(() => false);
  if (!selected) return false;
  const matchedOnce = await expect
    .poll(
      () =>
        target.evaluate((element) =>
          element.isConnected ? (element as HTMLSelectElement).value : null,
        ),
      { timeout: 5_000 },
    )
    .toBe(value)
    .then(() => true)
    .catch(() => false);
  if (!matchedOnce) return false;
  await new Promise((resolve) => setTimeout(resolve, 250));
  return await target
    .evaluate(
      (element, expected) =>
        element.isConnected && (element as HTMLSelectElement).value === expected,
      value,
    )
    .catch(() => false);
}

async function isVisuallyHiddenImplementationControl(
  locator: Locator | ElementHandle<SVGElement | HTMLElement>,
): Promise<boolean> {
  return locator.evaluate((element) => {
    const htmlElement = element as HTMLElement;
    if (htmlElement.getAttribute("aria-hidden") === "true") return true;
    const style = getComputedStyle(htmlElement);
    const bounds = htmlElement.getBoundingClientRect();
    const clipped =
      style.clip === "rect(0px, 0px, 0px, 0px)" ||
      style.clipPath === "inset(50%)" ||
      style.overflow === "hidden";
    return style.position === "absolute" && bounds.width <= 1 && bounds.height <= 1 && clipped;
  });
}

async function auditAndExerciseFields(page: Page, route: CoreCensusRoute): Promise<FieldAudit[]> {
  const controls = page.locator(
    "input:not([type='hidden']), textarea, select, [contenteditable='true']",
  );
  const audits: FieldAudit[] = [];
  const reauditedIndexes = new Set<number>();

  for (let index = 0; index < (await controls.count()); index += 1) {
    const control = controls.nth(index);
    // Pin the node FIRST — before even the visibility gates — so every
    // per-control read below (visibility, name, type, actionability,
    // exercise) describes this one element: any read through the live nth()
    // query can straddle a reorder onto a sibling.
    const pinnedControl = await control.elementHandle({ timeout: 1_000 }).catch(() => null);
    // Every skip driven by the pinned node's state must first ask whether the
    // live index still holds that node: a visible replacement that displaced
    // a hidden, detached, or unpinnable predecessor deserves its own audit
    // pass, bounded to one revisit per index.
    const liveIndexHoldsPinnedNode = async (): Promise<boolean> =>
      pinnedControl
        ? await control
            .evaluate((element, pinned) => element === pinned, pinnedControl, { timeout: 1_000 })
            .catch(() => false)
        : false;
    const reauditIndexOnce = (): void => {
      if (!reauditedIndexes.has(index)) {
        reauditedIndexes.add(index);
        index -= 1;
      }
    };
    if (!pinnedControl) {
      reauditIndexOnce();
      continue;
    }
    if (!(await pinnedControl.isVisible().catch(() => false))) {
      if (!(await liveIndexHoldsPinnedNode())) reauditIndexOnce();
      continue;
    }
    if (await isVisuallyHiddenImplementationControl(pinnedControl)) {
      if (!(await liveIndexHoldsPinnedNode())) reauditIndexOnce();
      continue;
    }

    let name = normalizeText(await accessibleNameForControl(pinnedControl).catch(() => ""));
    let nameRequiredSettling = false;
    if (name === "") {
      nameRequiredSettling = true;
      // A sibling control's exercise can re-render the page mid-read,
      // transiently reading as unnamed. Re-read THIS pinned element briefly
      // before judging; a genuinely unnamed control stays empty throughout.
      for (let attempt = 0; name === "" && pinnedControl && attempt < 5; attempt += 1) {
        await page.waitForTimeout(250);
        name = normalizeText(await accessibleNameForControl(pinnedControl).catch(() => ""));
      }
      if (name === "") {
        // A pinned node that is still connected and visible after the whole
        // settle window is a genuinely unnamed control and must fail below;
        // one that stayed hidden has nothing left to audit. A node that
        // DETACHED may have a live replacement at this index, so the index is
        // re-audited once — an unnamed replacement must not slip through
        // unaudited just because its predecessor churned away.
        const pinnedState = pinnedControl
          ? await pinnedControl
              .evaluate((element) => ({
                connected: element.isConnected,
                visible:
                  element.getBoundingClientRect().width > 0 &&
                  element.getBoundingClientRect().height > 0 &&
                  getComputedStyle(element).visibility !== "hidden",
              }))
              .catch(() => ({ connected: false, visible: false }))
          : { connected: false, visible: false };
        if (!(pinnedState.connected && pinnedState.visible)) {
          // Re-audit once if the live index no longer resolves to the pinned
          // node — whether it detached or a visible replacement displaced a
          // connected-but-hidden predecessor — so an unnamed replacement
          // cannot escape the census. An index still holding the pinned
          // (hidden or gone) node has nothing else to audit.
          const indexStillPinnedNode = await control
            .evaluate((element, pinned) => pinned !== null && element === pinned, pinnedControl, {
              timeout: 1_000,
            })
            .catch(() => false);
          if (!indexStillPinnedNode && !reauditedIndexes.has(index)) {
            reauditedIndexes.add(index);
            index -= 1;
          }
          continue;
        }
      }
    }
    // A control that gained its name during the settle window may have been
    // hidden by the same transition — a still-hidden pinned node is skipped
    // (and a displaced index re-audited), never exercised into a fatal
    // actionability timeout.
    if (nameRequiredSettling && name !== "") {
      const pinnedStillVisible = await pinnedControl
        .evaluate(
          (element) =>
            element.isConnected &&
            element.getBoundingClientRect().width > 0 &&
            element.getBoundingClientRect().height > 0 &&
            getComputedStyle(element).visibility !== "hidden",
        )
        .catch(() => false);
      if (!pinnedStillVisible) {
        if (!(await liveIndexHoldsPinnedNode())) reauditIndexOnce();
        continue;
      }
    }
    const type = await controlType(pinnedControl ?? control);
    expect(name, `${route.path} has a visible ${type} field without a user-facing name`).not.toBe(
      "",
    );

    // The audited identity is the pinned node. If a reorder moved the live
    // index off it, every later check and action would describe a DIFFERENT
    // control under this name and type — re-audit the index once instead of
    // misattributing.
    if (!(await liveIndexHoldsPinnedNode())) {
      reauditIndexOnce();
      continue;
    }

    // An actionability read that fails (the pinned node detached mid-read)
    // must not be coerced into a "read-only" classification — the failure is
    // preserved as null and triggers the bounded index re-audit so a visible
    // replacement gets audited instead.
    const disabled = await pinnedControl.isDisabled().catch(() => null);
    const editable = await pinnedControl.isEditable().catch(() => null);
    if (disabled === null || editable === null) {
      reauditIndexOnce();
      continue;
    }
    if (
      route.fieldPolicy === "audit-only" ||
      disabled ||
      !editable ||
      !isSafelyFillableFieldType(type)
    ) {
      audits.push({
        route: route.path,
        name,
        type,
        exercised: false,
        reason:
          route.fieldPolicy === "audit-only"
            ? "route is audit-only"
            : disabled
              ? "disabled"
              : !editable
                ? "read-only"
                : "control type is intentionally audit-only",
      });
      continue;
    }

    if (type === "select") {
      const namedControl = page.getByRole("combobox", { name, exact: true });
      const hasStableNamedControl = (await namedControl.count()) === 1;
      const stableControl = hasStableNamedControl ? namedControl : control;
      // EVERY select exercises through the pinned node — named ones too. An
      // accessible name can migrate to a different combobox when the value it
      // derives from changes (observed on the pheno comparison axis selects:
      // selecting "vigor" moved the name to the sibling still holding
      // "nose_loudness", failing a name-resolved verification). The named
      // locator is kept ONLY for restoration, where re-resolution across
      // re-renders is exactly what cleanup wants.
      if (!pinnedControl) {
        audits.push({
          route: route.path,
          name,
          type,
          exercised: false,
          reason: "could not pin the control before exercising it",
        });
        continue;
      }
      const snapshotTarget = pinnedControl;
      const selectSnapshot = await snapshotTarget.evaluate((element) => {
        const select = element as HTMLSelectElement;
        return {
          currentValue: select.value,
          // :disabled captures effective disablement — a direct attribute or
          // an ancestor <fieldset disabled> — matching what Playwright's
          // actionability checks actually honor. Visibility mirrors
          // Playwright's definition: a non-empty box without visibility
          // hidden.
          controlDisabled: select.matches(":disabled"),
          controlVisible:
            select.getBoundingClientRect().width > 0 &&
            select.getBoundingClientRect().height > 0 &&
            getComputedStyle(select).visibility !== "hidden",
          // Positive-evidence-only hit check: pointer-events none on the
          // control, or a FOREIGN element at its center (an overlay), marks
          // it blocked; a null hit (off-viewport) proves nothing and counts
          // as unobstructed so strictness is not weakened below the fold.
          controlReceivesEvents: (() => {
            if (getComputedStyle(select).pointerEvents === "none") return false;
            const rect = select.getBoundingClientRect();
            const hit = document.elementFromPoint(
              rect.left + rect.width / 2,
              rect.top + rect.height / 2,
            );
            return hit === null || hit === select || select.contains(hit) || hit.contains(select);
          })(),
          options: Array.from(select.options, (option) => ({
            value: option.value,
            disabled: option.disabled,
          })),
        };
      });
      const original = selectSnapshot.currentValue;
      const alternative = selectAvailableAlternativeValue(selectSnapshot.options, original);
      if (!alternative) {
        audits.push({
          route: route.path,
          name,
          type,
          exercised: false,
          reason: "no safe alternative option",
        });
        continue;
      }
      let selectionDispatched = false;
      try {
        // The pinned handle IS the element under audit: acting through it
        // makes exercise and identity atomic, so neither an index reorder nor
        // an accessible-name migration can route the action or its
        // verification to a look-alike sibling.
        await snapshotTarget.selectOption(alternative, { timeout: 5_000 });
        selectionDispatched = true;
        // A retained handle can read a DETACHED node's stale value, which
        // would equal the alternative and record a false exercise — only a
        // connected node's value counts; detachment yields null and routes
        // through the catch verdict as post-dispatch churn.
        await expect
          .poll(
            () =>
              snapshotTarget.evaluate((element) =>
                element.isConnected ? (element as HTMLSelectElement).value : null,
              ),
            { timeout: 5_000 },
          )
          .toBe(alternative);
      } catch (error) {
        // Only proven stability stays fatal. Re-read the pinned node and let
        // the pure decision helper judge: the same node still attached and
        // showing the snapshotted state — control disabled flag and full
        // option state alike — means a broken onChange, not churn. A node
        // that detached (evaluate rejects) or was never pinned cannot prove
        // anything.
        const liveState = await snapshotTarget
          .evaluate((element) => {
            const select = element as HTMLSelectElement;
            return {
              // A retained handle can still evaluate a DETACHED node with its
              // state intact ("Element is not attached to the DOM" from the
              // action, unchanged options here) — only a connected node can
              // prove the failure was not a re-render replacing it.
              connected: select.isConnected,
              disabled: select.matches(":disabled"),
              visible:
                select.getBoundingClientRect().width > 0 &&
                select.getBoundingClientRect().height > 0 &&
                getComputedStyle(select).visibility !== "hidden",
              receivesEvents: (() => {
                if (getComputedStyle(select).pointerEvents === "none") return false;
                const rect = select.getBoundingClientRect();
                const hit = document.elementFromPoint(
                  rect.left + rect.width / 2,
                  rect.top + rect.height / 2,
                );
                return (
                  hit === null || hit === select || select.contains(hit) || hit.contains(select)
                );
              })(),
              options: Array.from(select.options, (option) => ({
                value: option.value,
                disabled: option.disabled,
              })),
            };
          })
          .catch(() => undefined);
        if (
          fallbackSelectExerciseFailureIsFatal(
            {
              disabled: selectSnapshot.controlDisabled,
              visible: selectSnapshot.controlVisible,
              receivesEvents: selectSnapshot.controlReceivesEvents,
              options: selectSnapshot.options,
            },
            liveState,
            liveState?.connected ?? false,
          )
        ) {
          throw error;
        }
        // A dispatched alternative must not keep mutating filters and derived
        // page state for the rest of the route's audit. Restore a live
        // replacement that still reflects the dispatched alternative — the
        // logical-replacement guard from the fill path — and fail if that
        // state cannot be restored; a vanished selection owes nothing.
        if (selectionDispatched) {
          // Replacement identity needs more than the current value — selects
          // share common values ("all"), so a shifted unrelated sibling could
          // collide. The logical replacement must also carry the snapshotted
          // option list.
          const liveHoldsAlternative = await control
            .evaluate(
              (element, expected) => {
                const select = element as HTMLSelectElement;
                return (
                  select.isConnected &&
                  select.value === expected.alternative &&
                  select.options.length === expected.options.length &&
                  Array.from(select.options).every(
                    (option, optionIndex) =>
                      option.value === expected.options[optionIndex].value &&
                      option.disabled === expected.options[optionIndex].disabled,
                  )
                );
              },
              { alternative, options: selectSnapshot.options },
              { timeout: 1_000 },
            )
            .catch(() => false);
          if (liveHoldsAlternative) {
            const selectionRestored = await selectAndVerify(control, original);
            expect(
              selectionRestored,
              `${route.path} select "${name}" kept the census alternative and could not be restored`,
            ).toBe(true);
          }
        }
        // Distinct reasons keep the census report honest about WHEN the churn
        // hit: after a dispatched selection, the page reacting with a
        // re-render is evidence the control is live (a handler that throws
        // instead is caught by the lane's pageErrors fence); before dispatch
        // it is plain locator churn.
        audits.push({
          route: route.path,
          name,
          type,
          exercised: false,
          reason: selectionDispatched
            ? "re-rendered in response to selection before value verification"
            : "re-rendered mid-exercise without a unique accessible-name locator",
        });
        // Whatever displaced the pinned select at this index is unaudited
        // surface — give it the bounded re-audit pass, pre- or post-dispatch
        // alike.
        if (!(await liveIndexHoldsPinnedNode())) {
          reauditIndexOnce();
        }
        continue;
      }

      // Restore through the pinned node — the exercised element itself. The
      // named locator is not identity-safe for restoration either: the same
      // name migration that broke name-resolved exercise would restore a
      // sibling while the exercised select kept the alternative. The named
      // locator remains only as a detachment fallback, guarded by the
      // logical-replacement check (it must hold the dispatched alternative).
      // Cleanup stays best-effort: it must never turn a successfully
      // exercised field into a test-wide timeout.
      const pinnedHoldsOriginalOption = await snapshotTarget
        .evaluate(
          (element, expected) =>
            element.isConnected &&
            Array.from((element as HTMLSelectElement).options).some(
              (option) => option.value === expected,
            ),
          original,
        )
        .catch(() => false);
      let selectRestored: boolean;
      if (pinnedHoldsOriginalOption) {
        selectRestored = await selectAndVerify(snapshotTarget, original);
      } else {
        const namedHoldsAlternative = hasStableNamedControl
          ? await stableControl
              .evaluate(
                (element, expected) => (element as HTMLSelectElement).value === expected,
                alternative,
                { timeout: 1_000 },
              )
              .catch(() => false)
          : false;
        if (namedHoldsAlternative) {
          selectRestored = await selectAndVerify(stableControl, original);
        } else {
          // Success-then-remount without a usable named fallback: a live
          // replacement at the index that carries the snapshotted option
          // list AND still holds the dispatched alternative is the logical
          // replacement (same guard as the catch path) and gets restored; a
          // vanished selection owes nothing. Either way the displaced index
          // gets its bounded re-audit.
          const liveReplacementHoldsAlternative = await control
            .evaluate(
              (element, expected) => {
                const select = element as HTMLSelectElement;
                return (
                  select.isConnected &&
                  select.value === expected.alternative &&
                  select.options.length === expected.options.length &&
                  Array.from(select.options).every(
                    (option, optionIndex) =>
                      option.value === expected.options[optionIndex].value &&
                      option.disabled === expected.options[optionIndex].disabled,
                  )
                );
              },
              { alternative, options: selectSnapshot.options },
              { timeout: 1_000 },
            )
            .catch(() => false);
          selectRestored = liveReplacementHoldsAlternative
            ? await selectAndVerify(control, original)
            : true;
          if (!(await liveIndexHoldsPinnedNode())) reauditIndexOnce();
        }
      }
      // A non-persisting restore is ANNOTATED, not fatal: action-selects
      // legitimately consume a selection without round-tripping (observed on
      // the AI Doctor "Saved views" applier, whose placeholder never
      // returns). The annotation keeps the report honest, and the link
      // phase's full-reload navigation plus its revisit retry bound the
      // mutated-state risk.
      audits.push({
        route: route.path,
        name,
        type,
        exercised: true,
        ...(selectRestored
          ? {}
          : { reason: "exercised; original value did not persist after restore" }),
      });
      continue;
    }

    // The fill exercise goes through the same pinned node the name and type
    // describe, so a transient sibling can never absorb the fill and get the
    // original recorded as exercised. Verification stays STRICT — a value
    // that does not stick fails the census; only the resolution is pinned.
    const fillTarget = pinnedControl ?? control;
    const original = await fillTarget.inputValue().catch(() => "");
    const field = {
      type,
      accessibleName: name,
      min: await fillTarget.getAttribute("min"),
      max: await fillTarget.getAttribute("max"),
      step: await fillTarget.getAttribute("step"),
    };
    const placeholder = placeholderValueForField(field);
    let fillDispatched = false;
    try {
      await fillTarget.fill(placeholder, { timeout: 5_000 });
      fillDispatched = true;
      await expect
        .poll(
          () =>
            fillTarget.evaluate((element) =>
              element.isConnected ? ((element as HTMLInputElement).value ?? null) : null,
            ),
          { timeout: 5_000 },
        )
        .toBe(placeholder);
    } catch (error) {
      // Strictness is identity-scoped: a CONNECTED pinned node that failed to
      // take or keep the value is a real defect and still fails the census. A
      // node the page REPLACED mid-exercise (a controlled input remounting in
      // response to the fill) is churn, tagged by phase — the old live-locator
      // assertion silently passed on the replacement, which is exactly the
      // misattribution this path no longer allows.
      const pinnedStillConnected = pinnedControl
        ? await pinnedControl.evaluate((element) => element.isConnected).catch(() => false)
        : true;
      if (pinnedStillConnected) throw error;
      // Cleanup is identity-AGNOSTIC by design: the replacement input holds
      // the dispatched placeholder, and page content derived from it (e.g.
      // the timeline's diary-range link embeds its date values) must return
      // to its original shape before the link phase collects hrefs. Restoring
      // through the live locator is cleanup, not audit — exactly what the
      // pre-pinning code did. But cleanup is only owed when a fill actually
      // DISPATCHED: a pre-dispatch detachment changed nothing, and writing
      // the old value into whatever now holds the index would corrupt it.
      if (fillDispatched) {
        // The live node is only the LOGICAL replacement if it still holds
        // the dispatched placeholder — a removal that shifted an unrelated
        // sibling into the index must not be overwritten with the old
        // field's value. A vanished placeholder owes no cleanup.
        const liveHoldsPlaceholder = await control
          .evaluate(
            (element, expected) =>
              element.isConnected && ((element as HTMLInputElement).value ?? null) === expected,
            placeholder,
            { timeout: 1_000 },
          )
          .catch(() => false);
        if (liveHoldsPlaceholder) {
          const restoredReplacement = await fillAndVerify(control, original);
          expect(
            restoredReplacement,
            `${route.path} field "${name}" remounted after a fill and its replacement could not be restored`,
          ).toBe(true);
        }
      }
      audits.push({
        route: route.path,
        name,
        type,
        exercised: false,
        reason: fillDispatched
          ? "re-rendered in response to a fill before value verification"
          : "re-rendered before the fill could be dispatched",
      });
      // Whatever displaced the pinned input at this index is unaudited
      // surface — give it the bounded re-audit pass, pre- or post-dispatch
      // alike.
      if (!(await liveIndexHoldsPinnedNode())) {
        reauditIndexOnce();
      }
      continue;
    }
    // Restore prefers the pinned handle while it remains connected — a
    // reorder without detachment must not restore a sibling and leave the
    // audited field at the placeholder. The live-locator fallback runs ONLY
    // after confirmed detachment (a remount whose replacement holds the
    // dispatched placeholder), and an unrestorable field is FATAL: a field
    // that accepted the placeholder but cannot return to its original value
    // is a product defect, and silently leaving placeholder-derived state
    // would corrupt every later field and link audit.
    let restored = await fillAndVerify(fillTarget, original);
    if (!restored) {
      const pinnedGone = pinnedControl
        ? !(await pinnedControl.evaluate((element) => element.isConnected).catch(() => false))
        : true;
      if (pinnedGone) {
        // Same logical-replacement guard as the downgrade path: only a live
        // node still holding the dispatched placeholder is restored; a
        // shifted unrelated sibling is left untouched, nothing is owed for a
        // vanished placeholder, and the displaced index gets its bounded
        // re-audit.
        const liveHoldsPlaceholder = await control
          .evaluate(
            (element, expected) =>
              element.isConnected && ((element as HTMLInputElement).value ?? null) === expected,
            placeholder,
            { timeout: 1_000 },
          )
          .catch(() => false);
        if (liveHoldsPlaceholder) {
          restored = await fillAndVerify(control, original);
        } else {
          restored = true;
          if (!(await liveIndexHoldsPinnedNode())) reauditIndexOnce();
        }
      }
    }
    expect(
      restored,
      `${route.path} field "${name}" accepted the census placeholder but could not be restored`,
    ).toBe(true);
    audits.push({ route: route.path, name, type, exercised: true });
  }

  return audits;
}

async function revealDashboardClosedRows(page: Page, sourcePath: string): Promise<void> {
  // Closed dashboard rows keep their links in the document. Chromium still
  // reports client rects for those anchors, so the census records them, but
  // Playwright's :visible check does not. Open the rows before a dashboard
  // link audit so every recorded destination stays reachable.
  const pathname = new URL(sourcePath, APP_ORIGIN).pathname;
  if (pathname !== "/" && pathname !== "/dashboard") return;
  const redesign = page.getByTestId("dashboard-redesign");
  if ((await redesign.count()) === 0) return;
  const existing = page.getByTestId("dashboard-existing-features");
  if ((await existing.count()) > 0) {
    const alreadyOpen = await existing.evaluate((element) => (element as HTMLDetailsElement).open);
    if (!alreadyOpen) await existing.locator(":scope > summary").click();
  }
  for (let guard = 0; guard < 20; guard += 1) {
    const closed = redesign.locator("details:not([open]) > summary").first();
    if ((await closed.count()) === 0) break;
    await closed.click();
  }
}

async function visibleLinkAudits(page: Page, sourcePath: string): Promise<LinkAudit[]> {
  const rawLinks = await page.locator("a[href]").evaluateAll((elements) =>
    elements
      .filter((element) => {
        const htmlElement = element as HTMLElement;
        const style = getComputedStyle(htmlElement);
        return (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          htmlElement.getClientRects().length > 0
        );
      })
      .map((element) => {
        const htmlElement = element as HTMLAnchorElement;
        const imageAlt = Array.from(htmlElement.querySelectorAll("img"))
          .map((image) => image.alt)
          .join(" ");
        return {
          href: htmlElement.getAttribute("href"),
          download: htmlElement.hasAttribute("download"),
          name:
            htmlElement.getAttribute("aria-label") ||
            htmlElement.textContent ||
            imageAlt ||
            htmlElement.title ||
            "",
        };
      }),
  );

  return rawLinks.map((link) => {
    const name = normalizeText(link.name);
    expect(name, `${sourcePath} has a visible link without accessible text`).not.toBe("");
    const classification = classifyLink(link, MANIFEST_PATTERNS, APP_ORIGIN);
    expect(
      classification.disposition,
      `${sourcePath} contains ${classification.reason ?? "an invalid link"}: ${link.href}`,
    ).not.toBe("unsafe");
    expect(
      classification.disposition,
      `${sourcePath} links to a same-origin path missing from APP_ROUTES: ${link.href}`,
    ).not.toBe("unknown-route");
    return {
      sourcePath,
      href: link.href ?? "",
      name,
      classification,
    };
  });
}

async function assertMeaningfulPage(page: Page, expectedPath: string) {
  await page.waitForLoadState("domcontentloaded");
  await expect(
    page.locator("main").first(),
    `${expectedPath} must finish the app-shell loading state`,
  ).toBeVisible({ timeout: APP_SHELL_READY_TIMEOUT_MS });
  await expect(
    page.getByText("Loading…", { exact: true }),
    `${expectedPath} must not remain on the global loading screen`,
  ).toHaveCount(0, { timeout: APP_SHELL_READY_TIMEOUT_MS });
  await expect(page.locator("body")).not.toContainText("Oops! Page not found");
  await expect(page.locator("body")).not.toContainText("Application error");
  await expect(page.locator("body")).not.toContainText("ChunkLoadError");
  await expect
    .poll(
      async () =>
        normalizeText(
          await page
            .locator("main, body")
            .first()
            .innerText()
            .catch(() => ""),
        ).length,
      { message: `${expectedPath} must render meaningful page content` },
    )
    .toBeGreaterThan(40);

  const reconsentGate = page.getByTestId("agreement-reconsent-gate");
  await expect(
    reconsentGate,
    `${expectedPath} should not be hidden behind the legal re-consent gate in the accepted fixture`,
  ).toHaveCount(0);
}

async function assertExpectedRouteContent(page: Page, route: CoreCensusRoute) {
  const main = page.locator("main").first();

  for (const expected of route.expectedContent ?? []) {
    const locator =
      expected.kind === "test-id"
        ? main.getByTestId(expected.value).first()
        : expected.kind === "heading"
          ? main.getByRole("heading", { name: expected.value, exact: true }).first()
          : main.getByLabel(expected.value, { exact: true }).first();

    await expect(
      locator,
      `${route.path} must render its ${expected.kind} success contract: ${expected.value}`,
    ).toBeVisible({ timeout: 15_000 });

    if (expected.kind === "test-id" && expected.text) {
      await expect(
        locator,
        `${route.path} must render fixture-backed content in ${expected.value}`,
      ).toContainText(expected.text);
    }
  }
}

async function settleRouteReadsBeforeLinkAudit(page: Page, sourcePath: string) {
  // The census records links for a later revisit/click sweep, so the snapshot
  // must describe the route's settled read model rather than an intermediate
  // loading render. Dashboard's connected-loop evidence can change operating-frame
  // progress and conditional links after diary evidence settles. Once plant memory
  // exists, the operating frame intentionally does not render the first-time
  // checklist or its transient first-log CTA; the helper must still wait for all
  // read-driven state before recording revisit links.
  //
  // Every external request in this lane is hermetically intercepted above.
  // Playwright's built-in `networkidle` load state can remain latched after the
  // initial document, so it does not reliably re-arm for client-navigation
  // reads. Require a fresh quiet window over the fetch lifecycle observed by
  // the app itself. The unchanged app-shell timeout keeps the wait bounded.
  const readState = () =>
    page.evaluate(() => {
      const state = (
        window as typeof window & {
          __verdantCoreCensusRouteReads?: RouteReadTrackerState;
        }
      ).__verdantCoreCensusRouteReads;
      return state ? { ...state, now: performance.now() } : null;
    });
  let state = await readState();
  if (!state) {
    throw new Error(`${sourcePath} is missing the mocked-read lifecycle tracker`);
  }
  const deadline = Date.now() + APP_SHELL_READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    state = await readState();
    if (!state) {
      throw new Error(`${sourcePath} lost the mocked-read lifecycle tracker`);
    }
    if (state.pending === 0 && state.now - state.lastActivityAt >= ROUTE_READ_QUIET_WINDOW_MS) {
      expect(
        new URL(page.url()).pathname,
        `${sourcePath} changed routes while its mocked reads were settling`,
      ).toBe(new URL(sourcePath, APP_ORIGIN).pathname);
      return;
    }
    await page.waitForTimeout(25);
  }
  throw new Error(
    `${sourcePath} did not reach a mocked-read quiet window within ${APP_SHELL_READY_TIMEOUT_MS}ms (${state.pending} pending)`,
  );
}

async function navigateForAudit(page: Page, route: CoreCensusRoute) {
  const response = await page.goto(route.path, { waitUntil: "domcontentloaded" });
  expect(response?.status() ?? 200, `${route.path} document response`).toBeLessThan(400);
  await assertMeaningfulPage(page, route.path);
  const finalPath = new URL(page.url()).pathname;
  const expectedPathname = route.expectedPathname ?? new URL(route.path, APP_ORIGIN).pathname;
  expect(finalPath, `${route.path} unexpectedly redirected`).toBe(expectedPathname);
  await assertExpectedRouteContent(page, route);
  return finalPath;
}

async function clickEverySafeInternalHref(
  page: Page,
  linkAudits: readonly LinkAudit[],
  signedIn: boolean,
): Promise<string[]> {
  const unique = new Map<string, LinkAudit>();
  for (const link of linkAudits) {
    if (link.classification.disposition !== "navigate") continue;
    if (!unique.has(link.href)) unique.set(link.href, link);
  }

  const clicked: string[] = [];
  for (const link of unique.values()) {
    await test.step(`click ${link.href} from ${link.sourcePath}`, async () => {
      await page.goto(link.sourcePath, { waitUntil: "domcontentloaded" });
      await assertMeaningfulPage(page, link.sourcePath);
      await settleRouteReadsBeforeLinkAudit(page, link.sourcePath);
      await revealDashboardClosedRows(page, link.sourcePath);
      const anchor = page.locator(visibleLinkByHrefSelector(link.href)).first();
      // A data-dependent link can render on one visit and miss on the next
      // while its page's queries settle (observed: the dashboard's grow link
      // when the mocked grow list resolves empty on a revisit). One full
      // reload gives the data a second chance; a link that is still missing
      // afterwards fails the census exactly as before.
      const anchorVisibleOnFirstRender = await anchor
        .waitFor({ state: "visible", timeout: 10_000 })
        .then(() => true)
        .catch(() => false);
      if (!anchorVisibleOnFirstRender) {
        await page.goto(link.sourcePath, { waitUntil: "domcontentloaded" });
        await assertMeaningfulPage(page, link.sourcePath);
        await settleRouteReadsBeforeLinkAudit(page, link.sourcePath);
        await revealDashboardClosedRows(page, link.sourcePath);
      }
      await expect(anchor, `${link.href} must remain visible on ${link.sourcePath}`).toBeVisible({
        timeout: 10_000,
      });

      const target = await anchor.getAttribute("target");
      const expectedPathname = expectedCensusNavigationPath(
        link.classification.pathname ?? link.href,
        APP_ROUTES,
        signedIn,
      );
      if (target === "_blank") {
        const popupPromise = page.waitForEvent("popup", { timeout: 15_000 });
        await anchor.click();
        const popup = await popupPromise;
        await popup.waitForLoadState("domcontentloaded");
        await expect
          .poll(() => new URL(popup.url()).pathname, {
            message: `${link.href} must finish at its manifest-defined destination`,
          })
          .toBe(expectedPathname);
        await assertMeaningfulPage(popup, expectedPathname);
        await settleRouteReadsBeforeLinkAudit(popup, expectedPathname);
        await popup.close();
      } else {
        // Captured from the BROWSER, not from the census route spec: a route's
        // declared `path` may carry a query (e.g. "/daily-check?plantId=…"),
        // which never equals the bare `expectedPathname` — comparing against
        // it would leave the fragment assertion below permanently off on
        // those pages.
        const pathBeforeClick = new URL(page.url()).pathname;
        await anchor.click();
        await page.waitForLoadState("domcontentloaded");
        await expect
          .poll(() => new URL(page.url()).pathname, {
            message: `${link.href} must finish at its manifest-defined destination`,
          })
          .toBe(expectedPathname);
        // Same-document fragment link: the pathname assertion above is
        // trivially true BEFORE the click (the grower never leaves the page),
        // so without this the census would "pass" the link having proved
        // nothing. Assert the fragment actually landed — that is the whole
        // behaviour such a link exists for.
        //
        // Both conjuncts matter. `expectedPathname === pathBeforeClick` uses
        // the browser's real pre-click pathname (route specs may carry a
        // query). `expectedPathname === classification.pathname` confirms the
        // destination was NOT rewritten: on the signed-out lane
        // expectedCensusNavigationPath redirects protected targets to
        // /auth, and a fragment link clicked from /auth would otherwise
        // look same-page and be asserted for an anchor the redirect never
        // carries.
        const expectedHash = link.classification.hash;
        if (
          expectedHash &&
          expectedPathname === pathBeforeClick &&
          expectedPathname === link.classification.pathname
        ) {
          await expect
            .poll(() => new URL(page.url()).hash, {
              message: `${link.href} must move the grower to its in-page anchor`,
            })
            .toBe(`#${expectedHash}`);
        }
        await assertMeaningfulPage(page, expectedPathname);
        await settleRouteReadsBeforeLinkAudit(page, expectedPathname);
      }
      clicked.push(link.href);
    });
  }
  return clicked;
}

async function runLaneCensus(
  page: Page,
  lane: LaneReport["lane"],
  routes: readonly CoreCensusRoute[],
): Promise<LaneReport> {
  const context = page.context();
  const signedIn = lane === "authenticated";
  const network: NetworkAudit = {
    blockedMutations: [],
    unexpectedExternalFetches: [],
    mockedReadRequests: 0,
  };
  const report: LaneReport = {
    lane,
    routeAudits: [],
    fieldAudits: [],
    linkAudits: [],
    clickedInternalHrefs: [],
    consoleErrors: [],
    pageErrors: [],
    network,
  };

  installContextErrorAudit(context, report);
  if (signedIn) await seedFakeSession(context);
  await seedDeniedAnalyticsConsent(context);
  await installNetworkFence(context, signedIn, network);

  for (const route of routes) {
    await test.step(`audit ${route.label} (${route.path})`, async () => {
      const pageErrorsBefore = report.pageErrors.length;
      const finalPath = await navigateForAudit(page, route);
      const auditedUrl = page.url();
      const fields = await auditAndExerciseFields(page, route);
      // Exercising a navigation-backed select may legitimately change the
      // location. Link provenance must still come from the exact route that
      // was audited, never from the destination mislabeled as route.path.
      if (page.url() !== auditedUrl) {
        const response = await page.goto(auditedUrl, { waitUntil: "domcontentloaded" });
        expect(response?.status() ?? 200, `${route.path} document response`).toBeLessThan(400);
        await assertMeaningfulPage(page, route.path);
        await assertExpectedRouteContent(page, route);
      }
      // A route that redirects (#2045: signed-in /onboarding → /) is audited
      // for the redirect only: its landing page's links belong to that page's
      // own route. A route that stays on its own pathname keeps route.path,
      // because its query is part of the revisit.
      const redirected = finalPath !== new URL(route.path, APP_ORIGIN).pathname;
      await settleRouteReadsBeforeLinkAudit(page, redirected ? finalPath : route.path);
      if (!redirected) await revealDashboardClosedRows(page, route.path);
      const links = redirected ? [] : await visibleLinkAudits(page, route.path);
      report.fieldAudits.push(...fields);
      report.linkAudits.push(...links);
      report.routeAudits.push({
        path: route.path,
        label: route.label,
        finalPath,
        visibleFields: fields.length,
        visibleLinks: links.length,
      });
      expect(
        report.pageErrors.slice(pageErrorsBefore),
        `${route.path} emitted an uncaught browser error`,
      ).toEqual([]);
    });
  }

  report.clickedInternalHrefs = await clickEverySafeInternalHref(page, report.linkAudits, signedIn);

  console.log(
    `[core-census:${lane}] routes=${report.routeAudits.length} fields=${report.fieldAudits.length} exercised=${report.fieldAudits.filter((field) => field.exercised).length} links=${report.linkAudits.length} clicked=${report.clickedInternalHrefs.length} reads=${network.mockedReadRequests}`,
  );

  expect(network.blockedMutations, "the census must never trigger a mutation").toEqual([]);
  expect(
    network.unexpectedExternalFetches,
    "the census must not depend on unmocked external fetches",
  ).toEqual([]);
  expect(report.pageErrors, "the census must not emit uncaught browser errors").toEqual([]);

  await test.info().attach(`${lane}-core-link-form-census.json`, {
    body: Buffer.from(JSON.stringify(report, null, 2)),
    contentType: "application/json",
  });
  return report;
}

test.describe("core link and form census", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(
      test.info().project.name !== MOCKED_PROJECT,
      `core census runs once, under the ${MOCKED_PROJECT} project`,
    );
    await page.clock.setFixedTime(CORE_CENSUS_FIXED_TIME);
  });

  test("scheduled public network fence blocks the exact ancillary script and audits other requests", async ({
    page,
  }) => {
    test.setTimeout(30_000);
    const network: NetworkAudit = {
      blockedMutations: [],
      unexpectedExternalFetches: [],
      mockedReadRequests: 0,
    };
    const report: LaneReport = {
      lane: "public",
      routeAudits: [],
      fieldAudits: [],
      linkAudits: [],
      clickedInternalHrefs: [],
      consoleErrors: [],
      pageErrors: [],
      network,
    };
    installContextErrorAudit(page.context(), report);
    await installNetworkFence(page.context(), false, network);

    const requestThroughBrowser = async (url: string, method = "GET") => {
      const consoleError = page.waitForEvent("console", {
        predicate: (message) => message.type() === "error" && message.location().url === url,
      });
      const result = await page.evaluate(
        async ({ requestUrl, requestMethod }) => {
          try {
            await fetch(requestUrl, { method: requestMethod, mode: "no-cors" });
            return "completed";
          } catch {
            return "blocked";
          }
        },
        { requestUrl: url, requestMethod: method },
      );
      await consoleError;
      return result;
    };

    const scriptUrl = "https://va.vercel-scripts.com/v1/script.debug.js";
    expect(await requestThroughBrowser(scriptUrl)).toBe("blocked");
    expect(network.unexpectedExternalFetches).toEqual([]);
    expect(report.consoleErrors).toEqual([]);

    const unexpectedRequests = [
      { url: scriptUrl, method: "POST" },
      { url: `${scriptUrl}?unexpected=1`, method: "GET" },
      { url: "https://va.vercel-scripts.com/v1/other.js", method: "GET" },
      { url: "https://va.vercel-scripts.com.example.invalid/v1/script.debug.js", method: "GET" },
      { url: "https://census-unapproved.example.invalid/script.js", method: "GET" },
    ];
    for (const { url, method } of unexpectedRequests) {
      expect(await requestThroughBrowser(url, method)).toBe("blocked");
    }
    expect(network.unexpectedExternalFetches).toEqual(
      unexpectedRequests.map(({ url, method }) => `${method} ${url}`),
    );
    // The same-URL POST is caught by the network audit above; resource errors
    // for all four nonmatching URLs must also survive the console audit.
    expect(report.consoleErrors).toHaveLength(4);

    const unrelatedError = page.waitForEvent("console", {
      predicate: (message) => message.text() === "census unrelated script error",
    });
    await page.evaluate((url) => {
      const script = document.createElement("script");
      script.textContent = `console.error("census unrelated script error");\n//# sourceURL=${url}`;
      document.head.append(script);
    }, scriptUrl);
    expect((await unrelatedError).location().url).toBe(scriptUrl);
    expect(report.consoleErrors).toHaveLength(5);
    expect(report.consoleErrors[report.consoleErrors.length - 1]).toContain(
      "census unrelated script error",
    );
    expect(network.blockedMutations).toEqual([]);
    expect(network.mockedReadRequests).toBe(0);
    expect(report.pageErrors).toEqual([]);
  });

  test("scheduled authenticated Dashboard operating frame settles delayed diary evidence before recording revisit links", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const network: NetworkAudit = {
      blockedMutations: [],
      unexpectedExternalFetches: [],
      mockedReadRequests: 0,
    };
    await seedFakeSession(page.context());
    await seedDeniedAnalyticsConsent(page.context());
    await installNetworkFence(page.context(), true, network);

    let releaseDiaryRead = () => {};
    const diaryReadGate = new Promise<void>((resolve) => {
      releaseDiaryRead = resolve;
    });
    await page.context().route(/\/rest\/v1\/diary_entries(?:\?|$)/, async (route) => {
      await diaryReadGate;
      await route.fallback();
    });

    const dashboardRoute = AUTHENTICATED_CORE_CENSUS_ROUTES[0];
    expect(dashboardRoute.path).toBe("/dashboard");
    await navigateForAudit(page, dashboardRoute);

    const progressPill = page.getByTestId("onboarding-progress-pill");
    await expect(progressPill).toHaveAttribute("data-complete-count", "3");

    await expect(page.getByTestId("onboarding-checklist-card")).toHaveCount(0);
    await expect(page.getByTestId("onboarding-step-first_log")).toHaveCount(0);
    await expect(page.getByTestId("dashboard-ready")).toBeVisible();
    await expect(page.getByTestId("dashboard-daily-grow-check-entry")).toHaveCount(0);
    await page.getByTestId("dashboard-existing-features").locator("summary").click();
    await revealDashboardClosedRows(page, dashboardRoute.path);
    await expect(page.getByTestId("tonight-tent-home-log")).toHaveAttribute(
      "href",
      `/daily-check?growId=${GROW_ID}`,
    );
    // Desktop chrome exemption (GDP D1.2-A): AppShell's header Quick Log trigger.
    expect(await visibleLogControls(page)).toEqual([
      "header-quick-log-trigger",
      "tonight-tent-home-log",
    ]);

    await revealDashboardClosedRows(page, dashboardRoute.path);
    const pendingHrefs = (await visibleLinkAudits(page, dashboardRoute.path)).map(
      (link) => link.href,
    );
    expect(
      pendingHrefs,
      "the plants-present operating frame must not reintroduce the onboarding first-log CTA",
    ).not.toContain(dashboardPath(GROW_ID));

    const settlePromise = settleRouteReadsBeforeLinkAudit(page, dashboardRoute.path);
    const settledBeforeRelease = await Promise.race([
      settlePromise.then(() => true),
      new Promise<false>((resolve) => setTimeout(() => resolve(false), 100)),
    ]);

    expect(
      settledBeforeRelease,
      "the settling helper must wait for the delayed diary evidence read",
    ).toBe(false);

    releaseDiaryRead();
    await settlePromise;

    await expect(progressPill).toHaveAttribute("data-complete-count", "4");
    await expect(page.getByTestId("onboarding-checklist-card")).toHaveCount(0);
    await expect(page.getByTestId("onboarding-step-first_log")).toHaveCount(0);

    await revealDashboardClosedRows(page, dashboardRoute.path);
    const settledHrefs = (await visibleLinkAudits(page, dashboardRoute.path)).map(
      (link) => link.href,
    );
    expect(
      settledHrefs,
      "the settled operating frame must not contain a stale grow-scoped onboarding CTA",
    ).not.toContain(dashboardPath(GROW_ID));

    expect(network.blockedMutations, "the focused regression must remain read-only").toEqual([]);
    expect(
      network.unexpectedExternalFetches,
      "the focused regression must remain hermetic",
    ).toEqual([]);
  });

  test("scheduled authenticated click sweep settles source and destination reads", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const context = page.context();
    const network: NetworkAudit = {
      blockedMutations: [],
      unexpectedExternalFetches: [],
      mockedReadRequests: 0,
    };
    const report: LaneReport = {
      lane: "authenticated",
      routeAudits: [],
      fieldAudits: [],
      linkAudits: [],
      clickedInternalHrefs: [],
      consoleErrors: [],
      pageErrors: [],
      network,
    };
    installContextErrorAudit(context, report);
    await seedFakeSession(context);
    await seedDeniedAnalyticsConsent(context);
    await installNetworkFence(context, true, network);

    const plantPath = `/plants/${PLANT_ID}`;
    const tentPath = `/tents/${TENT_ID}`;
    await page.goto(plantPath, { waitUntil: "domcontentloaded" });
    await assertMeaningfulPage(page, plantPath);
    await settleRouteReadsBeforeLinkAudit(page, plantPath);
    const plantLink = (await visibleLinkAudits(page, plantPath)).find(
      ({ href }) =>
        href.startsWith("/daily-check?") &&
        href.includes(`plantId=${PLANT_ID}`) &&
        href.includes("from=plant-detail") &&
        href.includes("method=note"),
    );

    await page.goto(tentPath, { waitUntil: "domcontentloaded" });
    await assertMeaningfulPage(page, tentPath);
    await settleRouteReadsBeforeLinkAudit(page, tentPath);
    const tentLink = (await visibleLinkAudits(page, tentPath)).find(({ href }) =>
      href.startsWith(`/plants/${PLANT_ID}`),
    );
    if (!plantLink || !tentLink) {
      throw new Error("the fixture must expose Plant Daily Check and Tent Plant links");
    }

    const sourceProbePath = "/__core-census-source-settle-probe";
    const destinationProbePath = "/__core-census-destination-settle-probe";
    const createProbeGate = () => {
      let release = () => {};
      let markSeen = () => {};
      const pending = new Promise<void>((resolve) => {
        release = resolve;
      });
      const seen = new Promise<void>((resolve) => {
        markSeen = resolve;
      });
      return { pending, release, seen, markSeen };
    };
    const sourceGate = createProbeGate();
    const destinationGate = createProbeGate();
    const fulfillAfter = async (
      route: Parameters<Parameters<BrowserContext["route"]>[1]>[0],
      gate: ReturnType<typeof createProbeGate>,
    ) => {
      gate.markSeen();
      await gate.pending;
      await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    };
    await context.route(`**${sourceProbePath}`, (route) => fulfillAfter(route, sourceGate));
    await context.route(`**${destinationProbePath}`, (route) =>
      fulfillAfter(route, destinationGate),
    );
    await page.addInitScript(
      ({ sourcePath, destinationPath, sourceProbe, destinationProbe }) => {
        window.addEventListener("DOMContentLoaded", () => {
          if (window.location.pathname === sourcePath) {
            void window.fetch(sourceProbe).catch(() => undefined);
          }
        });
        const pushState = window.history.pushState;
        window.history.pushState = function (...args) {
          pushState.apply(this, args);
          if (window.location.pathname === destinationPath) {
            void window.fetch(destinationProbe).catch(() => undefined);
          }
        };
      },
      {
        sourcePath: plantPath,
        destinationPath: "/daily-check",
        sourceProbe: sourceProbePath,
        destinationProbe: destinationProbePath,
      },
    );

    const failedReads: string[] = [];
    context.on("requestfailed", (request) => {
      const pathname = new URL(request.url()).pathname;
      if (
        pathname.startsWith("/auth/v1/") ||
        pathname.startsWith("/rest/v1/") ||
        pathname === sourceProbePath ||
        pathname === destinationProbePath
      ) {
        failedReads.push(pathname);
      }
    });

    const sweepPromise = clickEverySafeInternalHref(page, [plantLink, tentLink], true);
    try {
      await sourceGate.seen;
      await assertMeaningfulPage(page, plantPath);
      const leftSourceBeforeRelease = await page
        .waitForURL((url) => url.pathname === "/daily-check", { timeout: 1_000 })
        .then(() => true)
        .catch(() => false);
      expect(
        leftSourceBeforeRelease,
        "the click sweep must drain source reads before following its link",
      ).toBe(false);

      sourceGate.release();
      await destinationGate.seen;
      await assertMeaningfulPage(page, "/daily-check");
      const beganNextSourceBeforeRelease = await page
        .waitForURL((url) => url.pathname === tentPath, { timeout: 1_000 })
        .then(() => true)
        .catch(() => false);
      expect(
        beganNextSourceBeforeRelease,
        "the click sweep must drain destination reads before loading its next source",
      ).toBe(false);

      destinationGate.release();
      await expect(sweepPromise).resolves.toEqual([plantLink.href, tentLink.href]);
    } finally {
      sourceGate.release();
      destinationGate.release();
      await sweepPromise.catch(() => undefined);
    }

    expect(failedReads, "the settled click sweep must not abort mocked reads").toEqual([]);
    expect(report.consoleErrors, "the settled click sweep must not log console errors").toEqual([]);
    expect(report.pageErrors, "the settled click sweep must not emit page errors").toEqual([]);
    expect(network.blockedMutations, "the focused click sweep must remain read-only").toEqual([]);
    expect(
      network.unexpectedExternalFetches,
      "the focused click sweep must remain hermetic",
    ).toEqual([]);
  });

  for (const [index, routes] of PUBLIC_CORE_CENSUS_BATCHES.entries()) {
    test(`audits every scheduled public page, visible field, and safe internal link (batch ${index + 1}/${PUBLIC_CORE_CENSUS_BATCHES.length})`, async ({
      page,
    }) => {
      // Preserve the timeout and all per-route assertions. Independent batches
      // prevent earlier pages from consuming the last route's entire budget.
      test.setTimeout(420_000);
      const report = await runLaneCensus(page, "public", routes);
      expect(report.routeAudits.map((route) => route.path)).toEqual(
        routes.map((route) => route.path),
      );
      expect(report.linkAudits.length).toBeGreaterThan(0);
      expect(report.clickedInternalHrefs.length).toBeGreaterThan(0);
    });
  }

  test.describe("authenticated census batches", () => {
    test.describe.configure({ mode: "parallel" });

    for (const [index, routes] of AUTHENTICATED_CORE_CENSUS_BATCHES.entries()) {
      test(`audits every scheduled authenticated page, visible field, and safe internal link (batch ${index + 1}/${AUTHENTICATED_CORE_CENSUS_BATCHES.length})`, async ({
        page,
      }) => {
        test.setTimeout(1_800_000);
        const report = await runLaneCensus(page, "authenticated", routes);
        expect(report.routeAudits.map((route) => route.path)).toEqual(
          routes.map((route) => route.path),
        );
        expect(report.fieldAudits.length).toBeGreaterThan(0);
        expect(report.linkAudits.length).toBeGreaterThan(0);
        expect(report.clickedInternalHrefs.length).toBeGreaterThan(0);
      });
    }
  });
});

/**
 * Identity of every visible Log control (links and buttons named Log, Quick
 * Log or Open Quick Log; not Log out or Start Check), sorted: its test ID,
 * or for an untagged control its landmark label and href. GDP D1.1-A/D1.2-A
 * (docs/specs/dashboard-single-log-entry-readiness-marker.md): the page body
 * shows only the home card's Log; AppShell's chrome triggers are named
 * exemptions. A new duplicate fails the exact set.
 */
async function visibleLogControls(page: Page): Promise<string[]> {
  const name = /^(open )?(quick )?log$/i;
  const ids: string[] = [];
  for (const role of ["link", "button"] as const) {
    // One atomic read per role: a re-render between per-index reads could
    // otherwise count a control twice or skip it.
    const roleIds = await page
      .getByRole(role, { name })
      .filter({ visible: true })
      .evaluateAll((elements) =>
        elements.map((element) => {
          const testId = element.getAttribute("data-testid");
          if (testId) return testId;
          const landmark = element.closest("nav, header, main, aside")?.getAttribute("aria-label");
          return `${landmark ?? "unlabelled region"} > ${element.getAttribute("href") ?? element.tagName}`;
        }),
      );
    ids.push(...roleIds);
  }
  return ids.sort();
}
