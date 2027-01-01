import { useAlertTargetNames } from "@/hooks/useAlertTargetNames";
import {
  buildActionDecisionSummary,
  type ActionDecisionNames,
  type ActionDecisionRow,
} from "@/lib/actionQueueDecisionSummaryRules";

interface ActionDecisionSummaryProps {
  row: ActionDecisionRow | null;
  growName?: string | null;
  names: ActionDecisionNames;
}

/** Presenter: what the grower is deciding, as a real label/value list. */
export default function ActionDecisionSummary({
  row,
  growName,
  names,
}: ActionDecisionSummaryProps) {
  return (
    <dl
      data-testid="action-decision-summary"
      className="space-y-2 rounded-md border border-border/60 bg-secondary/20 p-3 text-sm"
    >
      {buildActionDecisionSummary(row, { names, growName }).map((line) => (
        <div
          key={line.key}
          data-testid={`action-decision-${line.key}`}
          className="grid grid-cols-[4rem_minmax(0,1fr)] gap-2"
        >
          <dt className="text-muted-foreground">{line.label}</dt>
          <dd className="[overflow-wrap:anywhere]">{line.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** For pages that do not already hold tent and plant names. Reads while mounted. */
export function ActionDecisionSummaryWithNames(props: Omit<ActionDecisionSummaryProps, "names">) {
  const names = useAlertTargetNames();
  return <ActionDecisionSummary {...props} names={names} />;
}
