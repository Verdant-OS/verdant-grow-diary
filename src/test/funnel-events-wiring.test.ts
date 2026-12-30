/**
 * Funnel event wiring — static source contracts.
 *
 * Pins each growth-calendar event to its canonical
 * emission seam, and fences the module against privacy regressions:
 *
 *   signup                  → Auth.tsx (after supabase.auth.signUp succeeds)
 *                             and AuthProvider (first Google OAuth session)
 *   grow_created            → Grows.tsx (after insert succeeds)
 *   tent_created            → CreateTentDialog.tsx (after insert succeeds)
 *   plant_created           → CreatePlantDialog.tsx (after insert succeeds)
 *   csv_history_onboarding_ready
 *                           → Onboarding.tsx (after explicit starter setup + safe handoff)
 *   quick_log_saved         → shared privacy-safe wrapper from every mounted
 *                             Quick Log success seam
 *   csv_import_started      → EnvironmentCsvImportLauncher.tsx (modal open intent)
 *   csv_import_completed    → EnvironmentCsvImportLauncher.tsx (success block)
 *   csv_history_ai_doctor_clicked
 *                           → ImportedSensorHistoryAiDoctorHandoff.tsx (grower CTA click)
 *   ai_doctor_cta_clicked   → plantTentAlertsDoctorCtaTracking.ts (alert CTA click)
 *   ai_doctor_review_started / historical_ai_review_started /
 *   ai_doctor_result_received / ai_doctor_session_saved
 *                           → PlantDetailAiDoctorLiveReview.tsx
 *   paywall_viewed          → Pricing.tsx + Upgrade.tsx + AI Doctor limit (mount effects)
 *   paywall_cta_clicked     → explicit Free AI Doctor limit pricing CTA click
 *   checkout_started        → usePaddleCheckout.ts (authenticated openCheckout)
 *   subscription_activated  → CheckoutSuccess.tsx (server-confirmed flip)
 *   checkout_return_completed
 *                           → destination-mounted router-state consumer
 *
 * Pure text assertions — no DB, no rendering.
 */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { relative, resolve } from "node:path";
import { FUNNEL_PARAM_KEYS } from "@/lib/funnelAnalytics";
import { readAllRouteModuleSources } from "./helpers/routeManifestSyncHarness";

const ROOT = resolve(__dirname, "../..");
const read = (p: string) => readFileSync(resolve(ROOT, p), "utf8");

const MODULE = read("src/lib/funnelAnalytics.ts");
const QUICK_LOG_MODULE = read("src/lib/quickLogSuccessTelemetry.ts");
const EVENT_MAP = read("docs/v0-loop-event-map.md");

function listSourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "test" ? [] : listSourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const LEGACY_QUICK_LOG_SAVE_CALL =
  /saveViaRpc\(\s*built\.payload,\s*saveEventType === "watering"\s*\?\s*\{\s*expectedWaterTarget:\s*saveTarget\s*\}\s*:\s*\{\s*telemetryIntent:\s*saveEventType\s*\},?\s*\)/;

const QUICK_LOG_V2_SAVE_CALLERS = [
  {
    file: "src/components/QuickLog.tsx",
    telemetryIntent: LEGACY_QUICK_LOG_SAVE_CALL,
  },
  {
    file: "src/components/QuickLogV2Sheet.tsx",
    // Recovery submits the frozen intent rather than a mutable form action.
    telemetryIntent:
      /save\(exactManualSubmission\.payload,\s*\{\s*telemetryIntent:\s*submissionAction,\s*verifyPersistedNote:\s*pendingManualSubmission !== null,\s*canContinueNote,?\s*\}\)/,
  },
  { file: "src/components/AiDoctorCheckInPreviewPanel.tsx", telemetryIntent: null },
  { file: "src/components/FieldNotebookMount.tsx", telemetryIntent: null },
  { file: "src/pages/EcowittIngestAudit.tsx", telemetryIntent: null },
  {
    file: "src/components/PlantQuickLog.tsx",
    telemetryIntent:
      /save\(built\.payload,\s*\{\s*telemetryIntent:\s*"plant_quick_log",\s*canContinueNote:\s*canContinue,?\s*\}\)/,
  },
  {
    file: "src/components/DashboardRedesignMount.tsx",
    telemetryIntent:
      /save\(built\.payload,\s*\{\s*telemetryIntent:\s*request\.action,\s*verifyPersistedNote:\s*request\.action === "note",?\s*\}\)/,
  },
] as const;

const SEAMS: Array<{ event: string; file: string; extra?: RegExp[] }> = [
  {
    event: "signup",
    file: "src/pages/Auth.tsx",
    extra: [/trackFunnelEvent\("signup",\s*\{\s*method:\s*"email"\s*\}\)/],
  },
  {
    event: "signup",
    file: "src/store/auth.tsx",
    extra: [/trackFunnelEvent\("signup",\s*\{\s*method:\s*"google"\s*\}\)/],
  },
  { event: "grow_created", file: "src/pages/Grows.tsx" },
  { event: "tent_created", file: "src/components/CreateTentDialog.tsx" },
  { event: "plant_created", file: "src/components/CreatePlantDialog.tsx" },
  {
    event: "csv_history_onboarding_ready",
    file: "src/pages/Onboarding.tsx",
    extra: [/surface:\s*"onboarding"/],
  },
  { event: "csv_import_started", file: "src/components/EnvironmentCsvImportLauncher.tsx" },
  {
    event: "csv_import_completed",
    file: "src/components/EnvironmentCsvImportLauncher.tsx",
    extra: [/rows:\s*res\.insertedCount/],
  },
  {
    event: "csv_history_ai_doctor_clicked",
    file: "src/components/ImportedSensorHistoryAiDoctorHandoff.tsx",
    extra: [
      /trackFunnelEvent\(\s*"csv_history_ai_doctor_clicked",\s*\{\s*surface:\s*"imported_history",?\s*\}\s*\)/,
    ],
  },
  {
    event: "ai_doctor_cta_clicked",
    file: "src/lib/plantTentAlertsDoctorCtaTracking.ts",
    extra: [
      /trackFunnelEvent\("ai_doctor_cta_clicked",\s*\{\s*surface:\s*"tent_alert_row",\s*metric:\s*safeMetric,\s*severity:\s*safeSeverity,?\s*\}\)/,
    ],
  },
  {
    event: "ai_doctor_review_started",
    file: "src/components/PlantDetailAiDoctorLiveReview.tsx",
    extra: [/surface:\s*acceptedMode/],
  },
  {
    event: "historical_ai_review_started",
    file: "src/components/PlantDetailAiDoctorLiveReview.tsx",
    extra: [/trackFunnelEvent\(\s*"historical_ai_review_started"\s*\)/],
  },
  {
    event: "ai_doctor_result_received",
    file: "src/components/PlantDetailAiDoctorLiveReview.tsx",
    extra: [/trackFunnelEvent\("ai_doctor_result_received",\s*\{\s*surface\s*\}\)/],
  },
  {
    event: "ai_doctor_session_saved",
    file: "src/components/PlantDetailAiDoctorLiveReview.tsx",
    extra: [/trackFunnelEvent\("ai_doctor_session_saved",\s*\{\s*surface\s*\}\)/],
  },
  {
    event: "blueprint_cta_clicked",
    file: "src/components/PlantAssignedTentAlertsPanel.tsx",
    extra: [
      // Both fixed-vocabulary fields, no ids — and the metric can only be a
      // mapped token because the link itself is gated on the mapping.
      /trackFunnelEvent\("blueprint_cta_clicked",\s*\{\s*surface:\s*"tent_alert_row",\s*metric:\s*row\.metric \?\? undefined,\s*severity:\s*row\.severity,?\s*\}\)/,
    ],
  },
  {
    event: "blueprint_cta_clicked",
    file: "src/components/TentAlertsBlueprintHint.tsx",
    extra: [
      // The Daily Check hint is stage-level: no metric, no severity.
      /trackFunnelEvent\("blueprint_cta_clicked",\s*\{\s*surface:\s*"daily_check_hint",?\s*\}\)/,
    ],
  },
  {
    event: "credit_pack_cta_viewed",
    file: "src/components/PlantDetailAiDoctorLiveReview.tsx",
    extra: [
      /trackFunnelEvent\("credit_pack_cta_viewed",\s*\{\s*surface:\s*"ai_doctor_limit"\s*\}\)/,
      // Must key on the branch that actually renders the link.
      /creditNoticeKind === "wait"/,
    ],
  },
  {
    event: "credit_pack_cta_clicked",
    file: "src/components/PlantDetailAiDoctorLiveReview.tsx",
    extra: [
      /trackFunnelEvent\("credit_pack_cta_clicked",\s*\{\s*surface:\s*"ai_doctor_limit"\s*\}\)/,
      /onBuyCreditsClick=\{handleBuyCreditsClick\}/,
    ],
  },
  {
    event: "checkout_started",
    file: "src/hooks/usePaddleCheckout.ts",
    extra: [/plan:\s*options\.priceId/],
  },
  {
    event: "subscription_activated",
    file: "src/pages/CheckoutSuccess.tsx",
    extra: [/plan:\s*entitlement\.effectivePlanId/, /surface:\s*checkoutReturnSurface/],
  },
  {
    event: "checkout_return_completed",
    file: "src/hooks/useCheckoutReturnCompletionTracking.ts",
    extra: [/surface\s*\}/],
  },
  {
    event: "onboarding_back",
    file: "src/pages/StartYourRoom.tsx",
    extra: [/surface:\s*"start_room"/],
  },
  {
    event: "onboarding_restart",
    file: "src/pages/StartYourRoom.tsx",
    extra: [/surface:\s*"start_room"/],
  },
  {
    event: "onboarding_skip",
    file: "src/pages/StartYourRoom.tsx",
    extra: [/surface:\s*"start_room"/],
  },
];

const QUICK_LOG_SUCCESS_SEAMS: Array<{
  file: string;
  calls: number;
  extra: RegExp;
}> = [
  {
    file: "src/components/QuickLog.tsx",
    calls: 2,
    extra: /trackQuickLogSuccess\("water"\)/,
  },
  {
    file: "src/hooks/useQuickLogV2Save.ts",
    calls: 1,
    extra: /trackQuickLogSuccess\(options\.telemetryIntent,\s*\{\s*reused:/,
  },
  {
    file: "src/hooks/useQuickLogActivitySave.ts",
    calls: 2,
    extra: /trackQuickLogSuccess\(input\.activityId,\s*\{\s*reused:/,
  },
  {
    file: "src/components/QuickLogV2Sheet.tsx",
    calls: 2,
    extra:
      /trackQuickLogSuccess\("feed",\s*\{\s*reused:\s*result\.reused\s*\}\)[\s\S]*trackQuickLogSuccess\("water",\s*\{\s*reused:\s*wateringResult\.reused\s*\}\)/,
  },
];

describe("each funnel event fires from its canonical seam", () => {
  for (const seam of SEAMS) {
    it(`${seam.event} → ${seam.file}`, () => {
      const src = read(seam.file);
      expect(src).toMatch(new RegExp(`trackFunnelEvent\\(\\s*"${seam.event}"`));
      expect(src).toMatch(/from\s+["']@\/lib\/funnelAnalytics["']/);
      for (const rx of seam.extra ?? []) expect(src).toMatch(rx);
    });
  }

  it("paywall_viewed fires from each paywall surface with a privacy-safe surface param", () => {
    const pricing = read("src/pages/Pricing.tsx");
    const upgrade = read("src/pages/Upgrade.tsx");
    const aiDoctor = read("src/components/PlantDetailAiDoctorLiveReview.tsx");
    expect(pricing).toMatch(
      /trackFunnelEvent\("paywall_viewed",\s*\{\s*surface:\s*"pricing"\s*\}\)/,
    );
    expect(upgrade).toMatch(
      /trackFunnelEvent\("paywall_viewed",\s*\{\s*surface:\s*"upgrade"\s*\}\)/,
    );
    expect(aiDoctor).toMatch(
      /trackFunnelEvent\("paywall_viewed",\s*\{\s*surface:\s*"ai_doctor_limit"\s*\}\)/,
    );
    expect(aiDoctor).toContain("surface: AI_DOCTOR_POST_VALUE_UPGRADE_SURFACE");
    const blueprintSection = read("src/components/PlantBlueprintOverlaySection.tsx");
    expect(blueprintSection).toMatch(
      /trackFunnelEvent\("paywall_viewed",\s*\{\s*surface:\s*"blueprint_locked"\s*\}\)/,
    );
    // The impression must be stricter than the render: the locked branch also
    // shows on lookupFailed, but an unverified viewer may be entitled.
    expect(blueprintSection).toMatch(/!entLoading && !lookupFailed && !canUseCapability/);
    // Tent-alerts credit gate: impression fires only when the gated state
    // actually rendered (intercept + ready rows), deduped per EXPOSURE —
    // the reused /plants/:id route component means a per-mount boolean
    // would swallow the second plant's visibly-rendered paywall.
    const alertsPanel = read("src/components/PlantAssignedTentAlertsPanel.tsx");
    expect(alertsPanel).toMatch(
      /trackFunnelEvent\("paywall_viewed",\s*\{\s*surface:\s*ALERT_DOCTOR_CREDIT_GATE_SURFACE\s*\}\)/,
    );
    expect(alertsPanel).toMatch(/if \(!showCreditsNote\) return;/);
    expect(alertsPanel).toMatch(/if \(paywallTrackedForRef\.current === exposureKey\) return;/);
  });

  it("paywall_cta_clicked is wired only to explicit AI Doctor pricing actions", () => {
    const aiDoctor = read("src/components/PlantDetailAiDoctorLiveReview.tsx");
    const notice = read("src/components/AiCreditLimitNotice.tsx");
    const coach = read("src/pages/Coach.tsx");
    const callbackStart = aiDoctor.indexOf("const handleCreditLimitPlansClick");
    const callbackEnd = aiDoctor.indexOf("useEffect(() =>", callbackStart);
    const callback = aiDoctor.slice(callbackStart, callbackEnd);

    expect(callbackStart).toBeGreaterThan(-1);
    expect(callbackEnd).toBeGreaterThan(callbackStart);
    expect(callback).toMatch(
      /trackFunnelEvent\("paywall_cta_clicked",\s*\{\s*surface:\s*"ai_doctor_limit"\s*\}\)/,
    );
    expect(callback).not.toMatch(/user_id|plant_id|grow_id|tent_id|returnTo|email|plan/);
    expect(aiDoctor).toMatch(/onUpsellCtaClick=\{handleCreditLimitPlansClick\}/);
    expect(notice).toMatch(/onPrimaryCtaClick=\{onUpsellCtaClick\}/);
    expect(aiDoctor).toMatch(
      /const handlePostValuePlansClick[\s\S]{0,250}surface:\s*AI_DOCTOR_POST_VALUE_UPGRADE_SURFACE/,
    );
    expect(aiDoctor).toMatch(/onPrimaryCtaClick=\{handlePostValuePlansClick\}/);
    expect(coach).not.toContain("onUpsellCtaClick");

    // The one other paywall_cta_clicked emitter: the tent-alerts doctor-CTA
    // credit gate. Fixed surface token only — no plan, no ids.
    const alertsPanel = read("src/components/PlantAssignedTentAlertsPanel.tsx");
    expect(alertsPanel).toMatch(
      /trackFunnelEvent\("paywall_cta_clicked",\s*\{\s*surface:\s*ALERT_DOCTOR_CREDIT_GATE_SURFACE,?\s*\}\)/,
    );
    expect(alertsPanel).not.toMatch(/paywall_cta_clicked[\s\S]{0,200}plan:/);
  });

  it("quick_log_saved routes through the shared wrapper at every mounted success seam", () => {
    expect(QUICK_LOG_MODULE).toMatch(
      /trackFunnelEvent\("quick_log_saved",\s*\{\s*event_type:\s*eventType\s*\}\)/,
    );
    for (const seam of QUICK_LOG_SUCCESS_SEAMS) {
      const src = read(seam.file);
      expect(src).toMatch(/from\s+["']@\/lib\/quickLogSuccessTelemetry["']/);
      expect(src).toMatch(seam.extra);
      expect(src.match(/trackQuickLogSuccess\(/g) ?? []).toHaveLength(seam.calls);
      expect(src).not.toMatch(/trackFunnelEvent\(\s*["']quick_log_saved["']/);
    }
  });

  // This inventory recursively reads every source file. Permit normal parallel
  // Vitest contention as the app grows without weakening the assertion.
  it("inventories every production useQuickLogV2Save caller and requires explicit opt-in", () => {
    const actualCallers = listSourceFiles(resolve(ROOT, "src"))
      .map((file) => ({ absolute: file, relative: relative(ROOT, file).replace(/\\/g, "/") }))
      .filter((file) => file.relative !== "src/hooks/useQuickLogV2Save.ts")
      .filter((file) => /\buseQuickLogV2Save\s*\(/.test(readFileSync(file.absolute, "utf8")))
      .map((file) => file.relative)
      .sort();
    const expectedCallers = QUICK_LOG_V2_SAVE_CALLERS.map((caller) => caller.file).sort();
    expect(actualCallers).toEqual(expectedCallers);

    for (const caller of QUICK_LOG_V2_SAVE_CALLERS) {
      const src = read(caller.file);
      if (caller.telemetryIntent) {
        expect(src).toMatch(caller.telemetryIntent);
      } else {
        expect(src).not.toMatch(/telemetryIntent|trackQuickLogSuccess/);
      }
    }
  }, 15_000);
});

describe("ordering and safety constraints at the seams", () => {
  it("shared manual RPC telemetry defaults off and fires only after explicit confirmed success", () => {
    const src = read("src/hooks/useQuickLogV2Save.ts");
    const okBranch = src.indexOf("if (r.ok !== true)");
    const uuidGate = src.indexOf("if (!isUuid(r.grow_event_id))");
    const optIn = src.indexOf("if (options.telemetryIntent !== undefined)");
    const track = src.indexOf("trackQuickLogSuccess(options.telemetryIntent");
    const okReturn = src.indexOf("ok: true");
    expect(okBranch).toBeGreaterThan(-1);
    expect(uuidGate).toBeGreaterThan(okBranch);
    expect(optIn).toBeGreaterThan(uuidGate);
    expect(src.lastIndexOf("if (!canContinue())", optIn)).toBeGreaterThan(uuidGate);
    expect(track).toBeGreaterThan(optIn);
    expect(okReturn).toBeGreaterThan(track);
    expect(src).toMatch(/reused:\s*r\.reused === true/);
    expect(src).not.toMatch(/trackQuickLogSuccess\(payload\.p_action/);
  });

  it("legacy Quick Log tracks the grower's validated semantic UI selection", () => {
    const src = read("src/components/QuickLog.tsx");
    const supportedGate = src.indexOf("if (!isSupportedLegacyEventType(effectiveEventType))");
    const save = src.search(LEGACY_QUICK_LOG_SAVE_CALL);
    expect(supportedGate).toBeGreaterThan(-1);
    expect(save).toBeGreaterThan(supportedGate);
    expect(src).toMatch(
      /const waterClear = waterRecord \? await reconcilePendingStarterWaterClear\(waterRecord\)[\s\S]*if \(waterClear\?\.status === "cleared"\) trackQuickLogSuccess\("water"\)/,
    );
    expect(src).toMatch(
      /const clearance = await reconcilePendingStarterWaterClear\(record\)[\s\S]*if \(clearance\.status === "cleared"\) trackQuickLogSuccess\("water"\)/,
    );
    expect(src).not.toMatch(/telemetryIntent:\s*built\.payload\.p_action/);
  });

  it("structured feed, Water, and Plant Quick Log emit only after their write rejection gates", () => {
    const sheet = read("src/components/QuickLogV2Sheet.tsx");
    expect(sheet.indexOf('trackQuickLogSuccess("feed"')).toBeGreaterThan(
      sheet.indexOf("if (result.ok !== true)"),
    );
    expect(sheet).toMatch(/trackQuickLogSuccess\("feed",\s*\{\s*reused:\s*result\.reused/);
    expect(sheet.indexOf('trackQuickLogSuccess("water"')).toBeGreaterThan(
      sheet.indexOf("if (wateringResult.ok !== true)"),
    );
    expect(sheet).toMatch(/trackQuickLogSuccess\("water",\s*\{\s*reused:\s*wateringResult\.reused/);

    const plant = read("src/components/PlantQuickLog.tsx");
    const rejected = plant.indexOf("if (!result.ok)");
    const savedToast = plant.indexOf('toast.success("Log saved to timeline.")');
    expect(rejected).toBeGreaterThan(-1);
    expect(savedToast).toBeGreaterThan(rejected);
    expect(plant).toMatch(/telemetryIntent:\s*"plant_quick_log"/);
  });

  it("subscription_activated is gated on the server-confirmed flip and deduped", () => {
    const src = read("src/pages/CheckoutSuccess.tsx");
    expect(src).toMatch(
      /if \(!confirmed \|\| !hasCheckoutContext \|\| activationTrackedRef\.current\) return;/,
    );
    expect(src).toMatch(/activationTrackedRef\.current = true;/);
  });

  it("checkout_started fires only after the signed-in gate", () => {
    const src = read("src/hooks/usePaddleCheckout.ts");
    const userGate = src.indexOf("if (!user)");
    const track = src.indexOf('trackFunnelEvent("checkout_started"');
    expect(userGate).toBeGreaterThan(-1);
    expect(track).toBeGreaterThan(userGate);
  });

  it("grow_created fires only after a successful insert", () => {
    const src = read("src/pages/Grows.tsx");
    const persistence = read("src/lib/hierarchyCreatePersistence.ts");
    const persist = src.indexOf("persistHierarchyCreateAttempt");
    const unknownGate = src.indexOf('if (result.status === "unknown")', persist);
    const definitiveErrorGate = src.indexOf(
      'if (result.status === "definitive_error")',
      unknownGate,
    );
    const track = src.indexOf('trackFunnelEvent("grow_created")', definitiveErrorGate);
    expect(persistence).toMatch(/\.insert\(payload as never\)/);
    expect(persist).toBeGreaterThan(-1);
    expect(unknownGate).toBeGreaterThan(persist);
    expect(definitiveErrorGate).toBeGreaterThan(unknownGate);
    expect(track).toBeGreaterThan(definitiveErrorGate);
  });

  it("starter setup records every durable create even if a later step fails", () => {
    const page = read("src/pages/Onboarding.tsx");
    const service = read("src/lib/starterSetupService.ts");
    expect(page).toMatch(/runStarterSetup\([\s\S]*onCreated\(entity\)/);
    expect(page).toMatch(/entity === "grow"[\s\S]*trackFunnelEvent\("grow_created"\)/);
    expect(page).toMatch(/entity === "tent"[\s\S]*trackFunnelEvent\("tent_created"\)/);
    expect(page).toMatch(/entity === "plant"[\s\S]*trackFunnelEvent\("plant_created"\)/);

    const growCreate = service.indexOf("await db.createStarterGrow");
    const growNotify = service.indexOf('notifyCreated(callbacks, "grow")', growCreate);
    const tentCreate = service.indexOf("await db.createStarterTent", growNotify);
    const tentNotify = service.indexOf('notifyCreated(callbacks, "tent")', tentCreate);
    const plantCreate = service.indexOf("await db.createStarterPlant", tentNotify);
    const plantNotify = service.indexOf('notifyCreated(callbacks, "plant")', plantCreate);
    expect(growNotify).toBeGreaterThan(growCreate);
    expect(tentNotify).toBeGreaterThan(tentCreate);
    expect(plantNotify).toBeGreaterThan(plantCreate);
    expect(page).toMatch(/refreshGrows\(\)/);
    expect(page).toMatch(/invalidateQueries\(\{ queryKey: \["tents"\] \}\)/);
    expect(page).toMatch(/invalidateQueries\(\{ queryKey: \["plants"\] \}\)/);
  });

  it("csv_import_started records explicit modal-open intent and never a background read", () => {
    const src = read("src/components/EnvironmentCsvImportLauncher.tsx");
    const handler = src.indexOf("const handleOpen");
    const track = src.indexOf('trackFunnelEvent("csv_import_started")', handler);
    const open = src.indexOf("setOpen(true)", track);
    expect(handler).toBeGreaterThan(-1);
    expect(track).toBeGreaterThan(handler);
    expect(open).toBeGreaterThan(track);
    expect(src.match(/onClick=\{handleOpen\}/g) ?? []).toHaveLength(2);
  });

  it("AI Doctor generic start/result/save events are gated and locally deduped", () => {
    const src = read("src/components/PlantDetailAiDoctorLiveReview.tsx");
    const startHandler = src.indexOf("const handleInitialStart");
    const acceptedGate = src.indexOf("if (!review.canStart) return;", startHandler);
    const startDedupe = src.indexOf(
      "if (!entitlementLookupFailed && !reviewStartTrackedRef.current)",
      acceptedGate,
    );
    const startTrack = src.indexOf('trackFunnelEvent("ai_doctor_review_started"', startDedupe);
    const frozenMode = src.indexOf("acceptedReviewModeRef.current = acceptedMode", acceptedGate);
    expect(startTrack).toBeGreaterThan(startDedupe);
    expect(startDedupe).toBeGreaterThan(acceptedGate);
    expect(frozenMode).toBeGreaterThan(acceptedGate);
    expect(startDedupe).toBeGreaterThan(frozenMode);

    const resultGate = src.indexOf(
      'if (!activeReviewVisible || review.status !== "result" || !review.result) return;',
    );
    const resultSurface = src.indexOf("const surface = acceptedReviewModeRef.current", resultGate);
    const resultDedupe = src.indexOf(
      "if (trackedResultRef.current !== review.result)",
      resultSurface,
    );
    const resultTrack = src.indexOf('trackFunnelEvent("ai_doctor_result_received"', resultDedupe);
    const savedGate = src.indexOf('review.persistence.status === "saved"', resultTrack);
    const savedDedupe = src.indexOf(
      "trackedSessionIdRef.current !== review.persistence.sessionId",
      savedGate,
    );
    const savedTrack = src.indexOf('trackFunnelEvent("ai_doctor_session_saved"', savedDedupe);
    expect(resultSurface).toBeGreaterThan(resultGate);
    expect(resultDedupe).toBeGreaterThan(resultSurface);
    expect(resultTrack).toBeGreaterThan(resultDedupe);
    expect(savedGate).toBeGreaterThan(resultTrack);
    expect(savedDedupe).toBeGreaterThan(savedGate);
    expect(savedTrack).toBeGreaterThan(savedDedupe);

    const postValueGate = src.indexOf("!postValueUpgrade.visible", savedTrack);
    const postValueDedupe = src.indexOf(
      "trackedPostValuePaywallResultRef.current === review.result",
      postValueGate,
    );
    const postValueTrack = src.indexOf('trackFunnelEvent("paywall_viewed"', postValueDedupe);
    expect(postValueGate).toBeGreaterThan(savedTrack);
    expect(postValueDedupe).toBeGreaterThan(postValueGate);
    expect(postValueTrack).toBeGreaterThan(postValueDedupe);
  });

  it("checkout_return_completed fires only after confirmation and a sanitized return exists", () => {
    const success = read("src/pages/CheckoutSuccess.tsx");
    const effect = success.indexOf("const redirectedRef");
    const confirmedGate = success.indexOf("if (!confirmed) return;", effect);
    const safeGate = success.indexOf("if (!safeReturnTo) return;", confirmedGate);
    const dedupeGate = success.indexOf("if (redirectedRef.current) return;", safeGate);
    const contextGate = success.indexOf("hasCheckoutContext &&", dedupeGate);
    const markerEligibility = success.indexOf(
      "shouldCreateCheckoutReturnCompletionMarker(checkoutReturnSurface)",
      dedupeGate,
    );
    const marker = success.indexOf("buildCheckoutReturnNavigationState", markerEligibility);
    const navigate = success.indexOf("navigate(safeReturnTo", marker);
    expect(confirmedGate).toBeGreaterThan(effect);
    expect(safeGate).toBeGreaterThan(confirmedGate);
    expect(dedupeGate).toBeGreaterThan(safeGate);
    expect(contextGate).toBeGreaterThan(dedupeGate);
    expect(markerEligibility).toBeGreaterThan(contextGate);
    expect(marker).toBeGreaterThan(markerEligibility);
    expect(navigate).toBeGreaterThan(marker);

    const consumer = read("src/hooks/useCheckoutReturnCompletionTracking.ts");
    const readMarker = consumer.indexOf("readCheckoutReturnNavigationSurface(location.state)");
    const markerGate = consumer.indexOf("if (!surface) return;", readMarker);
    const track = consumer.indexOf('trackFunnelEvent("checkout_return_completed"', markerGate);
    const consume = consumer.indexOf("{ replace: true, state: null }", track);
    expect(readMarker).toBeGreaterThan(-1);
    expect(markerGate).toBeGreaterThan(readMarker);
    expect(track).toBeGreaterThan(markerGate);
    expect(consume).toBeGreaterThan(track);

    const app = readAllRouteModuleSources();
    const shell = read("src/components/AppShell.tsx");
    expect(app).not.toContain("useCheckoutReturnCompletionTracking");
    expect(shell).toMatch(/const \{ status: authStatus \} = useRequireAuth\(signedOutRedirect\)/);
    expect(shell).toMatch(
      /const \{ loading: entitlementLoading, entitlement \} = useMyEntitlements\(\{\s*enabled:\s*sessionReady,?\s*\}\)/,
    );
    expect(shell).not.toMatch(/useMyEntitlements\(\)/);
    expect(shell).toMatch(/authStatus === "authenticated"/);
    expect(shell).toMatch(/!entitlementLoading/);
    expect(shell).toMatch(/entitlement\.isActive/);
    expect(shell).toMatch(/entitlement\.effectivePlanId !== "free"/);
    expect(shell).toMatch(/useCheckoutReturnCompletionTracking\(paidDestinationReady\)/);
    expect(app).toMatch(/<Suspense[\s\S]*<Route element=\{<AppShell \/>\}>/);
  });

  it("historical_ai_review_started uses click-time accepted eligibility and defers start", () => {
    const src = read("src/components/PlantDetailAiDoctorLiveReview.tsx");
    const startBinding = src.indexOf(
      "const { start: startReview, status: reviewStatus } = review;",
    );
    const deferredStartEffect = src.indexOf("useEffect(() => {", startBinding);
    const deferredStartGuard = src.indexOf(
      "pendingAcceptedReviewStartRef.current !== historyScopeKey",
      deferredStartEffect,
    );
    const deferredStart = src.indexOf("startReview();", deferredStartGuard);
    const handler = src.indexOf("const handleInitialStart");
    const canStartGate = src.indexOf("if (!review.canStart) return;", handler);
    const requestGate = src.indexOf(
      "if (!packet || pendingAcceptedReviewStartRef.current === historyScopeKey) return;",
      canStartGate,
    );
    const acceptedGate = src.indexOf("if (!acceptedEligibility.allowed) {", requestGate);
    const rejectedReturn = src.indexOf("return;", acceptedGate);
    const acceptedMode = src.indexOf("const acceptedMode =", acceptedGate);
    const acceptedRequest = src.indexOf("setAcceptedReviewRequest({", acceptedGate);
    const historicalGate = src.indexOf(
      'acceptedEligibility.mode === "historical_review" &&',
      acceptedRequest,
    );
    const track = src.indexOf('trackFunnelEvent("historical_ai_review_started")', historicalGate);
    const retryHandler = src.indexOf("const handleRetryReview = () => {", handler);
    const staleRetryGuard = src.indexOf(
      'if (activeReviewVisibility.retryBlockedReason === "stale-evidence") {',
      retryHandler,
    );
    const retryInvoke = src.indexOf("review.retry();", staleRetryGuard);
    const handlerEnd = src.indexOf("const confidenceCopy", handler);

    expect(startBinding).toBeGreaterThan(-1);
    expect(deferredStartEffect).toBeGreaterThan(startBinding);
    expect(deferredStartGuard).toBeGreaterThan(deferredStartEffect);
    expect(deferredStart).toBeGreaterThan(deferredStartGuard);
    expect(handler).toBeGreaterThan(-1);
    expect(canStartGate).toBeGreaterThan(handler);
    expect(requestGate).toBeGreaterThan(canStartGate);
    expect(acceptedGate).toBeGreaterThan(requestGate);
    expect(rejectedReturn).toBeGreaterThan(acceptedGate);
    expect(acceptedMode).toBeGreaterThan(rejectedReturn);
    expect(src.slice(acceptedGate, acceptedMode)).toMatch(/return;\s*\}\s*$/);
    expect(acceptedRequest).toBeGreaterThan(acceptedMode);
    expect(historicalGate).toBeGreaterThan(acceptedRequest);
    expect(track).toBeGreaterThan(historicalGate);
    expect(retryHandler).toBeGreaterThan(track);
    expect(staleRetryGuard).toBeGreaterThan(retryHandler);
    expect(retryInvoke).toBeGreaterThan(staleRetryGuard);
    expect(src.slice(handler, handlerEnd)).not.toContain("startReview()");
    expect(src).toMatch(
      /onClick=\{review\.status === "error" \? handleRetryReview : handleInitialStart\}/,
    );
    expect(src).toMatch(
      /activeReviewRequest\s*\?\s*review\.status === "error" && canRetryReview && retryBlockedReason === null/,
    );
    expect(src).toMatch(
      /allowed\s*&&\s*historyRecovery\.state !== "decision_required"\s*&&\s*rootZoneRecovery\.state !== "decision_required"\s*&&\s*review\.status === "idle"/,
    );
    expect(src.match(/trackFunnelEvent\("historical_ai_review_started"\)/g) ?? []).toHaveLength(1);
  });
});

describe("funnelAnalytics module — privacy fences", () => {
  it("never allowlists grower-content param keys", () => {
    const keys = [...FUNNEL_PARAM_KEYS] as string[];
    for (const banned of ["note", "nickname", "email", "strain", "photo", "name"]) {
      expect(keys, `param allowlist must not include "${banned}"`).not.toContain(banned);
    }
  });

  it("documents the limited GA4 activation proxy separately from future authority", () => {
    expect(EVENT_MAP).toMatch(
      /csv_import_started → csv_import_completed →\s*csv_history_ai_doctor_clicked → ai_doctor_review_started →\s*ai_doctor_result_received → ai_doctor_session_saved → paywall_viewed →\s*paywall_cta_clicked → checkout_started/,
    );
    expect(EVENT_MAP).toMatch(/two\s+independent activation branches/);
    expect(EVENT_MAP).toMatch(
      /\*\*not\*\*\s+a requirement that every grower\s+complete Quick Log before importing CSV history/,
    );
    expect(EVENT_MAP).toMatch(/Diary activation branch:\s*quick_log_saved/);
    expect(EVENT_MAP).toMatch(/CSV-history acquisition branch:\s*csv_history_onboarding_ready/);
    expect(EVENT_MAP).toMatch(/historical-only branch marker/);
    expect(EVENT_MAP).toMatch(/surface: "imported_history"/);
    expect(EVENT_MAP).toMatch(/accepted\s+initial historical-review start with no properties/);
    expect(EVENT_MAP).toMatch(
      /at least 3 confirmed quick_log_saved events in a trailing 7-day window/,
    );
    expect(EVENT_MAP).toMatch(/calculated in GA4/);
    expect(EVENT_MAP).toMatch(/no\s+historical backfill/);
    expect(EVENT_MAP).toMatch(/ad blockers/);
    expect(EVENT_MAP).toMatch(/not authoritative cross-device, server-side, or signup-cohort/);
    expect(EVENT_MAP).toMatch(/future authoritative operator\/cohort aggregate/);
    expect(EVENT_MAP).toMatch(/not implemented or claimed/);
    expect(EVENT_MAP).toMatch(/client-only, non-authoritative intent signal/);
    expect(EVENT_MAP).toMatch(
      /not\s+a checkout start, subscription, entitlement grant, or revenue event/,
    );
  });

  it("has no network client, storage writes, or identifiers", () => {
    expect(MODULE).not.toMatch(/supabase|service_role|fetch\(|localStorage/);
    expect(MODULE).not.toMatch(/user_id|plant_id|grow_id|tent_id/);
  });

  it("guards gtag behind a typeof check (ad blockers / tests never throw)", () => {
    expect(MODULE).toMatch(/typeof g === "function"/);
  });

  it("is the only funnel gtag emitter — no seam calls gtag directly", () => {
    const seamFiles = [
      ...SEAMS.map((seam) => seam.file),
      ...QUICK_LOG_SUCCESS_SEAMS.map((seam) => seam.file),
      "src/pages/Onboarding.tsx",
    ];
    for (const file of seamFiles) {
      const src = read(file);
      expect(
        /gtag\(\s*["']event["']/.test(src),
        `${file} must route through a privacy-safe wrapper, not raw gtag`,
      ).toBe(false);
    }
  });

  it("the Quick Log wrapper sends only event_type and never raw content or identifiers", () => {
    expect(QUICK_LOG_MODULE).toMatch(
      /trackFunnelEvent\("quick_log_saved",\s*\{\s*event_type:\s*eventType\s*\}\)/,
    );
    expect(QUICK_LOG_MODULE).not.toMatch(/gtag\s*\(/);
    expect(QUICK_LOG_MODULE).not.toMatch(
      /user_id|plant_id|grow_id|tent_id|photo_url|raw_payload|sensor_value|strain_name/,
    );
    expect(QUICK_LOG_MODULE).not.toMatch(
      /localStorage|sessionStorage|indexedDB|supabase|fetch\s*\(/,
    );
  });
});
