/**
 * Reports — Grow Learning Hub
 *
 * Read-only index page that brings together existing grow learning surfaces:
 *  - Action Outcome Learning
 *  - Recent Outcomes
 *  - Environment Alerts
 *  - Sensor Context / Recent Readings
 *  - Timeline Activity Summary
 *
 * SAFETY:
 *  - No writes. No automation. No device control. No ai-coach call.
 *  - All aggregation lives in `src/lib/reportsHubViewModel.ts`.
 *  - Copy is observational. Never claims an action fixed an issue.
 */
import { Link } from "@/lib/react-router-compat";
import { LineChart, ArrowRight } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import EmptyState from "@/components/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useScopedGrow } from "@/hooks/useScopedGrow";
import { useGrows } from "@/store/grows";
import { useReportsHubData } from "@/hooks/useReportsHubData";
import {
  buildReportsHubSummary,
  REPORTS_HUB_DIARY_RANGE_REPORT_LABEL,
  REPORTS_HUB_EMPTY_COPY,
  REPORTS_HUB_SUBTITLE_COPY,
  type ReportsHubCard,
} from "@/lib/reportsHubViewModel";
import { buildReportsReviewQueue } from "@/lib/reportsHubReviewQueue";
import { LEARNING_GROUP_SAMPLE_THRESHOLD } from "@/lib/actionOutcomeLearningRules";
import ReportsReviewQueueSection from "@/components/ReportsReviewQueueSection";
import { buildReportsHubOnboarding } from "@/lib/reportsHubOnboarding";
import ReportsHubOnboardingSection from "@/components/ReportsHubOnboardingSection";
import { GrowFollowUpReviewSection } from "@/components/GrowFollowUpReviewSection";
import { growDetailPath, growLearningPath } from "@/lib/routes";
import {
  buildDiaryRangeReportUrl,
  defaultDiaryRangeReportRange,
} from "@/lib/diaryRangeReportNavigationRules";

export default function Reports() {
  const { scopedGrow } = useScopedGrow();
  const { activeGrow, grows, loading: growsLoading } = useGrows();
  const grow = scopedGrow ?? activeGrow ?? null;
  const data = useReportsHubData(grow?.id ?? null);

  const summary =
    grow && data.status === "ready"
      ? buildReportsHubSummary({
          growId: grow.id,
          growName: grow.name,
          outcomeSummary: data.outcomeSummary,
          outcomeLearning: data.outcomeLearning,
          alertsOpen: data.alertsOpen,
          alertsCritical: data.alertsCritical,
          alertsWarning: data.alertsWarning,
          latestSensorCapturedAt: data.latestSensorCapturedAt,
          recentSensorReadingCount: data.recentSensorReadingCount,
          diaryEntriesLast7d: data.diaryEntriesLast7d,
          diaryEntriesTotal: data.diaryEntriesTotal,
        })
      : null;

  const learningGroups = data.outcomeLearning?.groups ?? [];
  const lowSampleGroups = learningGroups.filter((g) => g.needs_more_data);
  const lowSampleSmallestCount = lowSampleGroups.length
    ? lowSampleGroups.reduce((min, g) => Math.min(min, g.totals?.total ?? Infinity), Infinity)
    : null;
  const reviewQueue = grow
    ? buildReportsReviewQueue({
        growId: grow.id,
        pendingOutcomeReviewCount: data.pendingOutcomeReviewCount,
        firstPendingActionId: data.firstPendingActionId,
        oldestPendingCompletedAt: data.oldestPendingCompletedAt,
        alertsOpen: data.alertsOpen,
        firstOpenAlertId: data.firstOpenAlertId,
        firstOpenAlertSeverity: data.firstOpenAlertSeverity,
        firstOpenAlertCreatedAt: data.firstOpenAlertCreatedAt,
        latestSensorCapturedAt: data.latestSensorCapturedAt,
        recentSensorReadingCount: data.recentSensorReadingCount,
        lowSampleLearningGroups: lowSampleGroups.length,
        lowSampleSmallestCount: lowSampleSmallestCount === Infinity ? null : lowSampleSmallestCount,
        lowSampleThreshold: LEARNING_GROUP_SAMPLE_THRESHOLD,
      })
    : { items: [], empty: true };

  const onboarding = buildReportsHubOnboarding({
    growId: grow?.id ?? null,
    diaryEntriesTotal: data.diaryEntriesTotal,
    recentSensorReadingCount: data.recentSensorReadingCount,
    latestSensorCapturedAt: data.latestSensorCapturedAt,
    outcomeTotal: data.outcomeSummary?.total ?? 0,
    alertsOpen: data.alertsOpen,
    // Unknown while the hub read is still loading, so the card stays hidden
    // instead of appearing at 0 and disappearing when the count arrives.
    plantCount: data.status === "ready" ? (data.plantCount ?? null) : null,
  });

  const hasNoGrow = !growsLoading && grows.length === 0;
  const showOnboarding =
    !hasNoGrow && grow !== null && data.status === "ready" && onboarding.visible;
  const showEmptyState =
    hasNoGrow ||
    (summary !== null && data.status === "ready" && summary.allEmpty && !showOnboarding);

  return (
    <div className="max-w-4xl mx-auto" data-testid="reports-page">
      <PageHeader
        title="Reports"
        description={REPORTS_HUB_SUBTITLE_COPY}
        icon={<LineChart className="h-5 w-5" />}
      />

      <Link
        to="/phone-test-report"
        className="mb-4 inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm text-primary"
      >
        Open Week 1 phone-test report
      </Link>

      {grow && (
        <div
          className="glass rounded-2xl px-4 py-2 mb-4 flex items-center justify-between text-xs gap-2 flex-wrap"
          aria-label="Reports grow scope"
        >
          <span className="text-muted-foreground">
            Showing reports for <span className="text-foreground font-medium">{grow.name}</span>
          </span>
          <span className="flex items-center gap-3">
            {/* Same entry Timeline offers: this grow, last 30 days (audit 2026-11-03, finding 11). */}
            <Link
              to={buildDiaryRangeReportUrl({
                growId: grow.id,
                ...defaultDiaryRangeReportRange(),
              })}
              className="text-primary hover:underline"
              data-testid="reports-diary-range-report-link"
            >
              {REPORTS_HUB_DIARY_RANGE_REPORT_LABEL}
            </Link>
            <Link to={growDetailPath(grow.id)} className="text-primary hover:underline">
              Open grow detail
            </Link>
          </span>
        </div>
      )}

      {showOnboarding && <ReportsHubOnboardingSection cards={onboarding.cards} />}

      {!showEmptyState && summary && !showOnboarding && (
        <ReportsReviewQueueSection items={reviewQueue.items} showEmptyState={reviewQueue.empty} />
      )}

      {grow?.id && data.status === "ready" && !showEmptyState && !showOnboarding && (
        <div className="mt-4 space-y-2">
          <GrowFollowUpReviewSection growId={grow.id} heading="Unresolved learning work" />
          <p className="text-xs text-muted-foreground">
            <Link
              to={growLearningPath(grow.id)}
              className="text-primary underline underline-offset-2"
            >
              Open the full learning review →
            </Link>
          </p>
        </div>
      )}

      {grow && data.status === "unavailable" ? (
        <div role="alert">
          <EmptyState
            icon={<LineChart className="h-6 w-6" />}
            title="Reports unavailable"
            description="Your report could not be loaded. Retry to check your grow data."
          />
          <Button variant="outline" onClick={data.retry}>
            Retry reports
          </Button>
        </div>
      ) : showEmptyState ? (
        <EmptyState
          icon={<LineChart className="h-6 w-6" />}
          title="No reports yet"
          description={REPORTS_HUB_EMPTY_COPY}
        />
      ) : summary ? (
        <section
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          aria-label="Grow learning report cards"
        >
          {summary.cards.map((card) => (
            <ReportsCard key={card.id} card={card} />
          ))}
        </section>
      ) : (
        <EmptyState
          icon={<LineChart className="h-6 w-6" />}
          title="Loading reports…"
          description="Gathering your grow learning data."
        />
      )}
    </div>
  );
}

function ReportsCard({ card }: { card: ReportsHubCard }) {
  return (
    <article
      className="glass rounded-2xl p-4 flex flex-col gap-2"
      aria-label={card.title}
      data-testid={`reports-card-${card.id}`}
    >
      <header>
        <h2 className="text-sm font-semibold">{card.title}</h2>
        <p className="text-xs text-muted-foreground mt-0.5">{card.description}</p>
      </header>
      <p className="text-base font-display">{card.primaryStat}</p>
      {card.secondaryStats.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {card.secondaryStats.map((s) => (
            <Badge key={s} variant="outline" className="text-[10px]">
              {s}
            </Badge>
          ))}
        </div>
      )}
      {card.caveat && <p className="text-[11px] text-muted-foreground">{card.caveat}</p>}
      <div className="mt-auto pt-2">
        <Link
          to={card.href}
          className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          data-testid={`reports-card-link-${card.id}`}
        >
          {card.hrefLabel}
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </article>
  );
}
