/**
 * PlantBlueprintOverlaySection — container for the Pro Blueprint overlay.
 *
 * Assembles the BlueprintOverlayViewModel inputs from live data and gates the
 * overlay behind the Pro `liveSensors` capability (client presentation gate,
 * matching the `advancedExports` pattern). Non-Pro growers see a PaywallCta.
 *
 * Read-only: no writes, no Action Queue, no device control. The overlay is
 * premium ANALYSIS over readings the grower already has — the SOP target bands
 * and green/amber/red scoring are the paid value.
 *
 * Wires the live snapshot (temp/rh/vpd/ppfd), plant stage, day/night (tent
 * light state), and the latest logged input EC/pH (feeding history). DLI still
 * renders as a "log a PPFD reading" nudge — it needs PPFD samples + a stored
 * timezone the schema does not carry yet.
 *
 * See docs/spec-pro-blueprint-overlay.md.
 */

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useBlueprintServerAccess } from "@/hooks/useBlueprintServerAccess";
import { Button } from "@/components/ui/button";
import { useNowTick } from "@/hooks/useNowTick";
import { ProBlueprintOverlay } from "@/components/ProBlueprintOverlay";
import { BlueprintTeaser } from "@/components/BlueprintTeaser";
import PaywallCta from "@/components/PaywallCta";
import { buildPaywallCtaViewModel } from "@/lib/paywallCtaViewModel";
import { buildBlueprintOverlayViewModel } from "@/lib/blueprintOverlayViewModel";
import { buildBlueprintTeaserViewModel } from "@/lib/blueprintTeaserViewModel";
import { selectLatestInputEcPh } from "@/lib/blueprintFeedingInput";
import { useLatestSensorSnapshot } from "@/hooks/useLatestSensorSnapshot";
import { useRootZoneObservations } from "@/hooks/useRootZoneObservations";
import { useMyEntitlements } from "@/hooks/useMyEntitlements";
import { useTemperatureUnitPreference } from "@/hooks/useTemperatureUnitPreference";
import { canUseCapability } from "@/lib/entitlements/capabilityAccess";
import { trackFunnelEvent } from "@/lib/funnelAnalytics";
import { cn } from "@/lib/utils";
import { BLUEPRINT_ACCESS_CHECK_FAILED_COPY } from "@/constants/blueprintAccessCopy";

export interface PlantBlueprintOverlaySectionProps {
  growId: string | null;
  tentId: string | null;
  plantId: string | null;
  stage: string | null;
  /** Tent light state (`tents.light_on`) for day/night temp bands. */
  isDay?: boolean | null;
  className?: string;
}

const PAYWALL_VM = buildPaywallCtaViewModel({
  featureTitle: "Pro Blueprint",
  requiredPlanLabel: "Craft",
  // Land the grower on Craft, pre-selected (annual = the Pricing default +
  // highest LTV), instead of the generic four-plan page they'd have to
  // re-navigate. `?plan=` is the canonical preselect (resolvePricingPlanPreselect).
  pricingHref: "/pricing?plan=craft_annual",
  unlockBullets: [
    "Score each reading green, amber or red against pro stage targets",
    "Per-stage VPD, temperature, humidity, EC, pH and light bands",
    "Day/night-aware temperature targets from your grow's light cycle",
  ],
});

export function PlantBlueprintOverlaySection({
  growId,
  tentId,
  plantId,
  stage,
  isDay = null,
  className,
}: PlantBlueprintOverlaySectionProps) {
  // Hooks are called unconditionally (React rules), before any early return.
  const temperatureUnit = useTemperatureUnitPreference();
  const now = useNowTick();
  const { entitlement, loading: entLoading, lookupFailed } = useMyEntitlements();
  const clientUnlocked = !lookupFailed && canUseCapability(entitlement, "blueprint");
  // The server decides: Blueprint readings load only after the server
  // verifies a Craft or Founder plan for the signed-in caller.
  const serverAccess = useBlueprintServerAccess(
    clientUnlocked,
    entitlement?.effectivePlanId ?? "none",
  );
  const unlocked = serverAccess.allowed;
  // Only fetch live/logged data once unlocked — the locked teaser is static
  // (derived from stage alone), so free growers trigger no sensor/feeding query.
  const snapState = useLatestSensorSnapshot(
    unlocked && tentId ? growId : null,
    unlocked && tentId ? [tentId] : [],
  );
  const rootZone = useRootZoneObservations(unlocked && plantId ? { kind: "plant", plantId } : null);

  // Paywall impression, once per mount. STRICTER than the render on purpose:
  // the locked branch also shows on lookupFailed (the section must show
  // something safe when the plan can't be read), but an unverified viewer may
  // well be Craft — counting them would inflate the upgrade funnel, the same
  // corruption the credit-denial notices guard against. So the impression
  // requires a settled, verified, genuinely-unentitled viewer.
  const lockedForVerifiedViewer =
    !entLoading && !lookupFailed && !canUseCapability(entitlement, "blueprint");
  const impressionTrackedRef = useRef(false);
  useEffect(() => {
    if (!lockedForVerifiedViewer || impressionTrackedRef.current) return;
    impressionTrackedRef.current = true;
    trackFunnelEvent("paywall_viewed", { surface: "blueprint_locked" });
  }, [lockedForVerifiedViewer]);

  // Presentation-only gate; the client hint is never authoritative for data
  // access (RLS enforces that). Blueprint is premium analysis, so hiding it
  // behind Pro is a UX gate, not a data gate.
  if (entLoading || serverAccess.pending) return null;

  // The client says Craft/Founder but the server check could not finish
  // (error or plan lookup failed). That is not a "no plan" answer, so never
  // upsell here; offer a retry instead. Blueprint data stays locked.
  if (!unlocked && serverAccess.failed) {
    return (
      <BlueprintAccessCheckFailed
        className={className}
        onRetry={serverAccess.retry ?? (() => undefined)}
      />
    );
  }

  if (!unlocked) {
    // Conversion demo: preview the real per-stage SOP target bands (what Craft
    // scores against) above the paywall CTA, so the paid value is concrete on
    // the grower's own plant. The teaser is pure — derived from stage + light
    // state only, with no live values, no scoring, and no data fetch (the data
    // hooks above are disabled while locked).
    const teaserVm = buildBlueprintTeaserViewModel({ stage, isDay }, temperatureUnit);
    return (
      <div data-testid="pro-blueprint-locked" className={cn("flex flex-col gap-3", className)}>
        <BlueprintTeaser vm={teaserVm} />
        <PaywallCta vm={PAYWALL_VM} data-testid="pro-blueprint-paywall" />
      </div>
    );
  }

  const vm = buildBlueprintOverlayViewModel(
    {
      stage,
      snapshot: tentId ? snapState.snapshot : null,
      sensorRead: snapState,
      feedingRead: rootZone,
      now,
      hasTent: !!tentId,
      latestFeeding: selectLatestInputEcPh(rootZone.observations),
      dli: null,
      isDay,
    },
    temperatureUnit,
  );

  return (
    <div className={className}>
      <ProBlueprintOverlay vm={vm} />
      {vm.retryEvidence && (
        <BlueprintEvidenceRetry growId={growId} retryFeeding={rootZone.refetch} />
      )}
    </div>
  );
}

function BlueprintEvidenceRetry({
  growId,
  retryFeeding,
}: {
  growId: string | null;
  retryFeeding: () => Promise<unknown>;
}) {
  const client = useQueryClient();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="mt-2"
      onClick={() => {
        void Promise.allSettled([
          client.invalidateQueries({
            predicate: (query) =>
              query.queryKey[0] === "latest-sensor-snapshot" && query.queryKey[2] === growId,
          }),
          retryFeeding(),
        ]);
      }}
    >
      Retry evidence
    </Button>
  );
}

function BlueprintAccessCheckFailed({
  className,
  onRetry,
}: {
  className?: string;
  onRetry: () => void;
}) {
  return (
    <div
      data-testid="pro-blueprint-check-failed"
      role="status"
      className={cn("rounded-md border border-border p-3 text-sm", className)}
    >
      <p className="font-medium text-foreground">{BLUEPRINT_ACCESS_CHECK_FAILED_COPY.title}</p>
      <p className="mt-1 text-muted-foreground">{BLUEPRINT_ACCESS_CHECK_FAILED_COPY.body}</p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-2"
        data-testid="pro-blueprint-check-retry"
        onClick={onRetry}
      >
        {BLUEPRINT_ACCESS_CHECK_FAILED_COPY.retry}
      </Button>
    </div>
  );
}

export default PlantBlueprintOverlaySection;
