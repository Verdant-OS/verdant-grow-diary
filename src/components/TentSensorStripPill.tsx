import type { TentSensorStripPillView } from "@/lib/tentSensorStripPillRules";
import { cn } from "@/lib/utils";

/** Compact status pill in the sensor strip's header on Grow → Tent. */
export default function TentSensorStripPill({
  pill,
  testId,
  className,
}: {
  pill: TentSensorStripPillView;
  testId: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium",
        pill.kind === "live" && "border-primary/50 text-primary",
        pill.kind === "stale" && "border-[hsl(var(--warning))] text-[hsl(var(--warning))]",
        (pill.kind === "offline" || pill.kind === "invalid") &&
          "border-destructive/60 text-destructive",
        !["live", "stale", "offline", "invalid"].includes(pill.kind) && "text-muted-foreground",
        className,
      )}
      data-testid={testId}
      data-kind={pill.kind}
    >
      {pill.label}
    </span>
  );
}
