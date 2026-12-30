import { formatDistanceToNow } from "date-fns";
import { TENT_SENSOR_STRIP_COPY, type TentSensorStripFreshness } from "@/lib/tentSensorStripRules";

/** Source, age and staleness for the compact sensor strip on Grow → Tent. */
export default function TentSensorStripFreshnessLine({
  freshness,
  testIdPrefix = "tent-detail-sensor-strip",
  emptyCopy = TENT_SENSOR_STRIP_COPY.none,
  ageShownAbove = false,
}: {
  freshness: TentSensorStripFreshness;
  testIdPrefix?: string;
  /** What to say when there is no reading. */
  emptyCopy?: string;
  /** The header pill already states the age and staleness; keep only the source. */
  ageShownAbove?: boolean;
}) {
  if (freshness.kind === "none") {
    return (
      <p
        className="mb-2 text-xs text-muted-foreground"
        data-testid={`${testIdPrefix}-freshness`}
        data-kind="none"
      >
        {emptyCopy}
      </p>
    );
  }
  return (
    <p
      className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
      data-testid={`${testIdPrefix}-freshness`}
      data-kind={freshness.kind}
      data-stale={freshness.stale ? "true" : "false"}
    >
      {freshness.kind === "mixed" ? (
        <>
          <span>{TENT_SENSOR_STRIP_COPY.mixedLead}</span>
          <span className="rounded-md border px-1.5 py-0.5">{TENT_SENSOR_STRIP_COPY.manual}</span>
          <span
            className="rounded-md border px-1.5 py-0.5"
            data-testid={`${testIdPrefix}-mixed-source`}
          >
            {freshness.sensorSourceLabel}
          </span>
          <span>{TENT_SENSOR_STRIP_COPY.mixedTimes}</span>
        </>
      ) : (
        <>
          <span className="rounded-md border px-1.5 py-0.5">{freshness.sourceLabel}</span>
          {freshness.capturedAt && !ageShownAbove ? (
            <span data-testid={`${testIdPrefix}-captured`}>
              Captured {formatDistanceToNow(new Date(freshness.capturedAt), { addSuffix: true })}
            </span>
          ) : null}
        </>
      )}
      {freshness.stale && !ageShownAbove ? (
        <span
          className="rounded-md border border-[hsl(var(--warning))] px-1.5 py-0.5 text-[hsl(var(--warning))]"
          data-testid={`${testIdPrefix}-stale`}
        >
          {TENT_SENSOR_STRIP_COPY.stale}
        </span>
      ) : null}
    </p>
  );
}
