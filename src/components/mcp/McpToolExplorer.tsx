/**
 * McpToolExplorer — interactive playground for the five advertised
 * Verdant MCP tools. Uses the same browser OAuth token minted by the
 * "Connect this browser" panel on Settings → Agent integrations.
 *
 * SAFETY:
 * - Read-only tools only (grows, diary, sensors, and bounded Grow Walk
 *   target/context reads). Grow Walk may read existing AI Doctor metadata and
 *   Action Queue summaries, but never invokes AI or changes/approves actions.
 * - The access token is never rendered, logged, or copied into the
 *   result payload. Only the tool's own `structuredContent`/`content`
 *   is shown.
 * - When there is no stored token the UI shows a Connect CTA that
 *   deep-links to Settings → Agent integrations; it does not attempt
 *   to start a second OAuth flow from the docs page.
 *
 * VALIDATION:
 * - Every input has an inline validator that runs on change AND blur.
 * - Errors appear beneath the specific field with `aria-invalid` +
 *   `aria-describedby` wired to a stable id, so the fix is obvious.
 * - Run is disabled while any field is invalid; a summary line names
 *   the fields that still need attention.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@/lib/react-router-compat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Loader2, Play, PlugZap, RotateCcw, ShieldAlert } from "lucide-react";
import { callMcpTool, hasStoredToken, type ToolCallOutcome } from "@/lib/mcp/browserOAuthClient";
import { useMcpBrowserSignIn } from "@/hooks/useMcpBrowserSignIn";
import { MCP_MANIFEST, getSupabaseOrigin } from "@/lib/mcp/manifestView";
import { loadLastValidInputs, saveLastValidInputs, type ToolName } from "@/lib/mcp/lastValidInputs";
import { readLocalToolPreferences } from "@/lib/mcp/localToolPreferences";

interface RunState {
  loading: boolean;
  outcome: ToolCallOutcome | null;
  ranAt: string | null;
  args: Record<string, unknown> | null;
  previousArgs: Record<string, unknown> | null;
}

const EMPTY: RunState = {
  loading: false,
  outcome: null,
  ranAt: null,
  args: null,
  previousArgs: null,
};

// ---------- pure diff helper ----------

export type ArgDiffKind = "added" | "removed" | "changed" | "unchanged";
export interface ArgDiffEntry {
  key: string;
  kind: ArgDiffKind;
  from: unknown;
  to: unknown;
}

export function diffArgs(
  prev: Record<string, unknown> | null,
  curr: Record<string, unknown> | null,
): ArgDiffEntry[] {
  const a = prev ?? {};
  const b = curr ?? {};
  const keys = Array.from(new Set([...Object.keys(a), ...Object.keys(b)])).sort();
  return keys.map((key) => {
    const inA = Object.prototype.hasOwnProperty.call(a, key);
    const inB = Object.prototype.hasOwnProperty.call(b, key);
    const from = a[key];
    const to = b[key];
    let kind: ArgDiffKind;
    if (inA && !inB) kind = "removed";
    else if (!inA && inB) kind = "added";
    else if (JSON.stringify(from) !== JSON.stringify(to)) kind = "changed";
    else kind = "unchanged";
    return { key, kind, from, to };
  });
}

function formatArgValue(v: unknown): string {
  if (v === undefined) return "—";
  return JSON.stringify(v);
}

const UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

// ---------- pure validators ----------

export function validateOptionalIntInRange(
  raw: string,
  min: number,
  max: number,
  fieldLabel: string,
): string | null {
  const t = raw.trim();
  if (t === "") return null;
  if (!/^-?\d+$/.test(t)) return `${fieldLabel} must be a whole number.`;
  const n = Number(t);
  if (!Number.isInteger(n) || n < min || n > max) {
    return `${fieldLabel} must be between ${min} and ${max}.`;
  }
  return null;
}

export function validateRequiredUuid(raw: string, fieldLabel: string): string | null {
  const t = raw.trim();
  if (t === "") return `${fieldLabel} is required.`;
  if (!UUID_RE.test(t)) {
    return `${fieldLabel} must be a UUID (8-4-4-4-12 hex, e.g. 3f2e1a4b-…-9d2f).`;
  }
  return null;
}

function coerceOptionalInt(raw: string): number | undefined {
  const t = raw.trim();
  if (t === "") return undefined;
  const n = Number(t);
  return Number.isInteger(n) ? n : undefined;
}

// ---------- presentational helpers ----------

function formatResult(outcome: ToolCallOutcome): string {
  if (outcome.status !== "ok") return outcome.message;
  const r = outcome.result;
  if (r.structuredContent !== undefined) {
    return JSON.stringify(r.structuredContent, null, 2);
  }
  if (Array.isArray(r.content)) {
    const text = r.content.find((c) => c.type === "text")?.text;
    if (text) {
      try {
        return JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        return text;
      }
    }
  }
  return JSON.stringify(r, null, 2);
}

function OutcomeBadge({ outcome }: { outcome: ToolCallOutcome | null }) {
  if (!outcome) return null;
  const variant =
    outcome.status === "ok"
      ? "default"
      : outcome.status === "unauthorized"
        ? "destructive"
        : "outline";
  const label =
    outcome.status === "ok"
      ? outcome.result.isError
        ? "Tool returned isError"
        : "Success"
      : outcome.status === "unauthorized"
        ? "Unauthorized"
        : outcome.status === "not_connected"
          ? "Not connected"
          : "Error";
  return <Badge variant={variant}>{label}</Badge>;
}

interface FieldError {
  id: string;
  label: string;
  message: string;
}

/**
 * Outcome categories the explorer renders guidance for. These are derived
 * from the low-level ToolCallOutcome plus JSON-RPC/tool text conventions
 * documented in /docs/mcp-api.
 */
export type OutcomeCategory =
  | "ok"
  | "unauthorized"
  | "not_connected"
  | "invalid_params"
  | "not_found"
  | "tool_error"
  | "transport_error";

export function classifyOutcome(outcome: ToolCallOutcome | null): OutcomeCategory | null {
  if (!outcome) return null;
  if (outcome.status === "not_connected") return "not_connected";
  if (outcome.status === "unauthorized") return "unauthorized";
  if (outcome.status === "error") {
    // JSON-RPC: -32602 = invalid params, -32601 = method/tool not found,
    // -32000..-32099 = server-defined. Fall back to message text for
    // servers that only stringify the failure.
    if (outcome.code === -32602) return "invalid_params";
    if (outcome.code === -32601) return "not_found";
    const m = outcome.message.toLowerCase();
    if (/invalid[_ ]?params|validation|schema|bad request/.test(m)) return "invalid_params";
    if (/not[_ ]?found|no such|unknown/.test(m)) return "not_found";
    if (/unauthorized|401|token/.test(m)) return "unauthorized";
    return "transport_error";
  }
  // status === "ok"
  if (outcome.result.isError) {
    const text = outcome.result.content?.find((c) => c.type === "text")?.text ?? "";
    const m = text.toLowerCase();
    if (/invalid[_ ]?params|validation|schema|must be|required/.test(m)) return "invalid_params";
    if (/not[_ ]?found|does not (?:exist|belong)|no rows|unknown/.test(m)) return "not_found";
    return "tool_error";
  }
  return "ok";
}

interface GuidanceCopy {
  tone: "destructive" | "warning";
  title: string;
  body: string;
  primaryAction: "reconnect" | "retry" | "fix_params" | null;
}

function guidanceFor(category: OutcomeCategory): GuidanceCopy | null {
  switch (category) {
    case "unauthorized":
      return {
        tone: "destructive",
        title: "Unauthorized (401)",
        body: "Your access token was rejected or expired. Reconnect this browser from Settings → Agent integrations, then retry.",
        primaryAction: "reconnect",
      };
    case "not_connected":
      return {
        tone: "warning",
        title: "Not connected",
        body: "This browser has no MCP session. Connect once from Settings → Agent integrations, then retry.",
        primaryAction: "reconnect",
      };
    case "invalid_params":
      return {
        tone: "destructive",
        title: "Invalid parameters",
        body: "The server rejected the arguments. Fix the highlighted fields above (UUID format, integer range) and run again.",
        primaryAction: "fix_params",
      };
    case "not_found":
      return {
        tone: "warning",
        title: "Not found for the signed-in grower",
        body: "The id was well-formed but doesn't match any of your own rows. Run list_grows to copy a real id, then retry.",
        primaryAction: "retry",
      };
    case "tool_error":
      return {
        tone: "destructive",
        title: "Tool returned isError",
        body: "The server accepted the call but the tool reported a failure. Read the payload below for details, then retry.",
        primaryAction: "retry",
      };
    case "transport_error":
      return {
        tone: "destructive",
        title: "Transport error",
        body: "The call couldn't complete. Check your connection and retry — repeated failures usually mean the endpoint is unreachable.",
        primaryAction: "retry",
      };
    case "ok":
      return null;
  }
}

function ToolCard({
  toolName,
  endpoint,
  connected,
  locallyEnabled = true,
  children,
  buildArgs,
  fieldErrors,
  hasInvalidFields = false,
  onAuthLost,
  onRunOutcome,
  onApplyArgs,
}: {
  toolName: ToolName;
  endpoint: string;
  connected: boolean;
  /**
   * Local (this-browser) preference from Settings → Agent integrations.
   * When false, this card will not call the tool — the server itself
   * still allows it for connected assistants.
   */
  locallyEnabled?: boolean;
  children: React.ReactNode;
  buildArgs: () => Record<string, unknown>;
  fieldErrors: FieldError[];
  /** Blocks execution even before the grower has touched a required field. */
  hasInvalidFields?: boolean;
  onAuthLost: () => void;
  onRunOutcome?: (outcome: ToolCallOutcome, category: OutcomeCategory) => void;
  onApplyArgs?: (args: Record<string, unknown>) => void;
}) {
  const [state, setState] = useState<RunState>(EMPTY);

  const tool = useMemo(() => MCP_MANIFEST.tools.find((t) => t.name === toolName)!, [toolName]);

  const hasVisibleErrors = fieldErrors.length > 0;
  const invalid = hasInvalidFields || hasVisibleErrors;

  const [showDiff, setShowDiff] = useState(false);
  const [onlyChanged, setOnlyChanged] = useState(true);
  const [confirmBeforeRetry, setConfirmBeforeRetry] = useState(true);
  const [retryPending, setRetryPending] = useState(false);
  const [justApplied, setJustApplied] = useState(false);
  const [preApplySnapshot, setPreApplySnapshot] = useState<Record<string, unknown> | null>(null);
  const [copiedArgs, setCopiedArgs] = useState(false);

  const run = useCallback(async () => {
    if (invalid || !locallyEnabled) return;
    const args = buildArgs();
    setJustApplied(false);
    setPreApplySnapshot(null);

    setState((prev) => ({
      loading: true,
      outcome: null,
      ranAt: null,
      args: prev.args,
      previousArgs: prev.args,
    }));
    const outcome = await callMcpTool(endpoint, toolName, args);
    setState((prev) => ({
      loading: false,
      outcome,
      ranAt: new Date().toISOString(),
      args,
      previousArgs: prev.previousArgs,
    }));
    if (outcome.status === "unauthorized" || outcome.status === "not_connected") {
      onAuthLost();
    }
    const category = classifyOutcome(outcome);
    if (category && onRunOutcome) onRunOutcome(outcome, category);
  }, [invalid, locallyEnabled, buildArgs, endpoint, toolName, onAuthLost, onRunOutcome]);

  const requestRetry = useCallback(() => {
    if (confirmBeforeRetry) {
      setRetryPending(true);
    } else {
      void run();
    }
  }, [confirmBeforeRetry, run]);

  const confirmRetry = useCallback(() => {
    setRetryPending(false);
    void run();
  }, [run]);

  const summaryId = `tool-explorer-${toolName}-validation-summary`;

  return (
    <section
      className="rounded-2xl border p-5 space-y-4"
      data-testid={`tool-explorer-${toolName}`}
      aria-label={tool.title}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="[overflow-wrap:anywhere]">
          <h3 className="text-lg font-semibold">
            <code className="font-mono">
              {tool.name
                .split("_")
                .flatMap((part, index) =>
                  index === 0 ? [part] : ["_", <wbr key={index} />, part],
                )}
            </code>
          </h3>
          <p className="text-sm text-muted-foreground max-w-prose">{tool.description}</p>
        </div>
        <Badge variant="outline">Read-only</Badge>
      </div>

      <div className="space-y-3">{children}</div>

      {hasVisibleErrors ? (
        <div
          id={summaryId}
          role="alert"
          aria-live="polite"
          data-testid={`tool-explorer-validation-${toolName}`}
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive space-y-1"
        >
          <p className="font-medium">
            Fix {fieldErrors.length === 1 ? "1 field" : `${fieldErrors.length} fields`} before
            running:
          </p>
          <ul className="list-disc pl-5">
            {fieldErrors.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  className="underline underline-offset-2 hover:no-underline"
                  onClick={() => {
                    const el = document.getElementById(e.id);
                    if (el) {
                      el.focus();
                      el.scrollIntoView({ block: "center", behavior: "smooth" });
                    }
                  }}
                >
                  {e.label}
                </button>
                : {e.message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {!locallyEnabled ? (
        <p
          className="text-xs text-muted-foreground"
          data-testid={`tool-explorer-local-disabled-${toolName}`}
        >
          Disabled in this browser — a local preference from Settings → Agent integrations. The
          server itself still allows this read-only tool for connected assistants; re-enable it on
          the status page to run it here.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          className="h-auto min-h-10 max-w-full whitespace-normal [overflow-wrap:anywhere] max-[380px]:block max-[380px]:px-2 max-[380px]:[&_svg]:inline-block"
          onClick={run}
          disabled={!connected || state.loading || invalid || !locallyEnabled}
          aria-describedby={hasVisibleErrors ? summaryId : undefined}
          data-testid={`tool-explorer-run-${toolName}`}
        >
          {state.loading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Play className="mr-2 h-4 w-4" aria-hidden />
          )}
          Run {tool.name}
        </Button>
        <OutcomeBadge outcome={state.outcome} />
        {state.ranAt ? (
          <span className="text-xs text-muted-foreground">Ran at {state.ranAt}</span>
        ) : null}
        {state.previousArgs && state.args ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setShowDiff((s) => !s)}
            aria-expanded={showDiff}
            aria-controls={`tool-explorer-diff-${toolName}`}
            data-testid={`tool-explorer-view-changes-${toolName}`}
          >
            {showDiff ? "Hide changes" : "View changes"}
          </Button>
        ) : null}
      </div>

      {state.previousArgs && state.args && showDiff
        ? (() => {
            const entries = diffArgs(state.previousArgs, state.args);
            const changed = entries.filter((e) => e.kind !== "unchanged");
            const visible = onlyChanged ? changed : entries;
            const unchangedCount = entries.length - changed.length;
            const counts = {
              added: changed.filter((e) => e.kind === "added").length,
              removed: changed.filter((e) => e.kind === "removed").length,
              changed: changed.filter((e) => e.kind === "changed").length,
            };
            const tagStyles = {
              added: {
                label: "added",
                badge:
                  "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
                newChip:
                  "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 border-emerald-500/30",
                oldChip: "",
              },
              removed: {
                label: "removed",
                badge: "bg-destructive/15 text-destructive border-destructive/30",
                newChip: "",
                oldChip: "bg-destructive/10 text-destructive border-destructive/30 line-through",
              },
              changed: {
                label: "changed",
                badge: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
                newChip:
                  "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 border-emerald-500/30",
                oldChip: "bg-destructive/10 text-destructive border-destructive/30 line-through",
              },
              unchanged: {
                label: "unchanged",
                badge: "bg-muted text-muted-foreground border-border",
                newChip: "bg-muted/60 text-muted-foreground border-border",
                oldChip: "bg-muted/60 text-muted-foreground border-border",
              },
            } as const;
            const onlyChangedId = `tool-explorer-only-changed-${toolName}`;
            return (
              <div
                id={`tool-explorer-diff-${toolName}`}
                data-testid={`tool-explorer-diff-${toolName}`}
                className="rounded-md border bg-muted/40 p-3 text-xs space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <p className="font-medium text-sm">Changes since previous request</p>
                    {changed.length === 0 ? (
                      <span className="text-muted-foreground">(no fields changed)</span>
                    ) : (
                      <span className="text-muted-foreground" aria-label="change summary">
                        {counts.added} added · {counts.changed} changed · {counts.removed} removed
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {state.args ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const json = JSON.stringify(state.args, null, 2);
                          try {
                            await navigator.clipboard.writeText(json);
                          } catch {
                            // clipboard may be unavailable (insecure context, denied
                            // permission); fall through so the button still confirms
                            // to the user rather than throwing.
                          }
                          setCopiedArgs(true);
                          window.setTimeout(() => setCopiedArgs(false), 1500);
                        }}
                        data-testid={`tool-explorer-copy-args-${toolName}`}
                        aria-label="Copy the current request arguments as JSON"
                      >
                        {copiedArgs ? "Copied" : "Copy applied args as JSON"}
                      </Button>
                    ) : null}
                    {onApplyArgs && changed.length > 0 && state.args ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            // Snapshot current form values BEFORE overwriting them
                            // so Undo can restore exactly what was on screen.
                            setPreApplySnapshot(buildArgs());
                            onApplyArgs(state.args!);
                            setJustApplied(true);
                          }}
                          data-testid={`tool-explorer-apply-changes-${toolName}`}
                          aria-label="Apply changed values to the form for retry"
                        >
                          Apply changes to form
                        </Button>
                        {justApplied && preApplySnapshot ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              onApplyArgs(preApplySnapshot);
                              setPreApplySnapshot(null);
                              setJustApplied(false);
                            }}
                            data-testid={`tool-explorer-undo-apply-${toolName}`}
                            aria-label="Undo — restore the form values from before Apply"
                          >
                            Undo
                          </Button>
                        ) : null}
                        {justApplied ? (
                          <Button
                            type="button"
                            size="sm"
                            onClick={requestRetry}
                            disabled={state.loading || invalid || !connected || retryPending}
                            aria-haspopup={confirmBeforeRetry ? "dialog" : undefined}
                            aria-expanded={retryPending || undefined}
                            data-testid={`tool-explorer-retry-now-${toolName}`}
                            aria-label="Retry now with the applied values"
                          >
                            <RotateCcw className="mr-2 h-4 w-4" aria-hidden />
                            Retry now
                          </Button>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                </div>

                {entries.length > 0 ? (
                  <div className="flex items-center gap-2">
                    <Switch
                      id={onlyChangedId}
                      checked={onlyChanged}
                      onCheckedChange={(v) => setOnlyChanged(Boolean(v))}
                      data-testid={`tool-explorer-only-changed-${toolName}`}
                      aria-describedby={`${onlyChangedId}-desc`}
                    />
                    <Label htmlFor={onlyChangedId} className="text-xs font-normal">
                      Show only changed args
                    </Label>
                    <span id={`${onlyChangedId}-desc`} className="text-muted-foreground">
                      {onlyChanged
                        ? unchangedCount > 0
                          ? `(${unchangedCount} unchanged hidden)`
                          : "(nothing hidden)"
                        : `(showing all ${entries.length})`}
                    </span>
                  </div>
                ) : null}
                {visible.length > 0 ? (
                  <ul className="space-y-2">
                    {visible.map((e) => {
                      const t = tagStyles[e.kind];
                      const isUnchanged = e.kind === "unchanged";
                      return (
                        <li
                          key={e.key}
                          className={`grid gap-1 rounded border p-2 sm:grid-cols-[auto_1fr] sm:gap-x-3 ${
                            isUnchanged ? "bg-background/30 opacity-70" : "bg-background/60"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${t.badge}`}
                            >
                              {t.label}
                            </span>
                            <span className="font-mono text-xs font-semibold">{e.key}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 font-mono">
                            {isUnchanged ? (
                              <span
                                className={`inline-block max-w-full truncate rounded border px-1.5 py-0.5 ${t.newChip}`}
                                title={formatArgValue(e.to)}
                              >
                                {formatArgValue(e.to)}
                              </span>
                            ) : (
                              <>
                                {e.kind !== "added" ? (
                                  <span
                                    className={`inline-block max-w-full truncate rounded border px-1.5 py-0.5 ${t.oldChip}`}
                                    title={formatArgValue(e.from)}
                                    aria-label={`previous value ${formatArgValue(e.from)}`}
                                  >
                                    {formatArgValue(e.from)}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground italic">(not set)</span>
                                )}
                                <span aria-hidden="true" className="text-muted-foreground">
                                  →
                                </span>
                                {e.kind !== "removed" ? (
                                  <span
                                    className={`inline-block max-w-full truncate rounded border px-1.5 py-0.5 ${t.newChip}`}
                                    title={formatArgValue(e.to)}
                                    aria-label={`new value ${formatArgValue(e.to)}`}
                                  >
                                    {formatArgValue(e.to)}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground italic">(removed)</span>
                                )}
                              </>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            );
          })()
        : null}

      {(() => {
        const category = classifyOutcome(state.outcome);
        const guidance = category ? guidanceFor(category) : null;
        if (!guidance) return null;
        const toneClass =
          guidance.tone === "destructive"
            ? "border-destructive/40 bg-destructive/10 text-destructive"
            : "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200";
        return (
          <div
            role="alert"
            aria-live="polite"
            data-testid={`tool-explorer-guidance-${toolName}`}
            data-category={category}
            className={`rounded-md border p-3 text-sm space-y-2 ${toneClass}`}
          >
            <p className="font-medium">{guidance.title}</p>
            <p>{guidance.body}</p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {guidance.primaryAction === "reconnect" ? (
                <Button asChild size="sm" variant="outline">
                  <Link to="/settings/agent-integrations">
                    <PlugZap className="mr-2 h-4 w-4" aria-hidden />
                    Reconnect this browser
                  </Link>
                </Button>
              ) : null}
              {guidance.primaryAction === "fix_params" && fieldErrors[0] ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const el = document.getElementById(fieldErrors[0].id);
                    if (el) {
                      el.focus();
                      el.scrollIntoView({ block: "center", behavior: "smooth" });
                    }
                  }}
                >
                  Jump to {fieldErrors[0].label}
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                onClick={requestRetry}
                disabled={state.loading || invalid || !connected || retryPending}
                aria-haspopup={confirmBeforeRetry ? "dialog" : undefined}
                aria-expanded={retryPending || undefined}
                data-testid={`tool-explorer-retry-${toolName}`}
              >
                <RotateCcw className="mr-2 h-4 w-4" aria-hidden />
                {guidance.primaryAction === "fix_params" ? "Retry with corrections" : "Retry"}
              </Button>
            </div>
            <label className="flex items-center gap-2 pt-1 text-xs font-normal">
              <Switch
                checked={confirmBeforeRetry}
                onCheckedChange={(v) => {
                  setConfirmBeforeRetry(v);
                  if (v === false) setRetryPending(false);
                }}
                aria-label="Confirm before retry"
                data-testid={`tool-explorer-confirm-toggle-${toolName}`}
              />
              <span>
                Confirm before retry
                <span className="ml-1 text-muted-foreground">
                  (recommended if a tool might have side effects)
                </span>
              </span>
            </label>
            {retryPending ? (
              <div
                role="alertdialog"
                aria-label="Confirm retry"
                data-testid={`tool-explorer-confirm-panel-${toolName}`}
                className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200 space-y-2"
              >
                <p className="font-medium">Re-run this tool?</p>
                <p>
                  All built-in tools are read-only, but confirming avoids repeating side effects if
                  a future tool ever isn't. The retry will send the current arguments as-is.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    onClick={confirmRetry}
                    data-testid={`tool-explorer-confirm-retry-${toolName}`}
                  >
                    Confirm retry
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setRetryPending(false)}
                    data-testid={`tool-explorer-cancel-retry-${toolName}`}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        );
      })()}

      <div role="status" aria-live="polite" data-testid={`tool-explorer-result-${toolName}`}>
        {state.outcome ? (
          <pre className="bg-muted text-foreground text-xs rounded-md p-4 overflow-x-auto border border-border max-h-96">
            <code>{formatResult(state.outcome)}</code>
          </pre>
        ) : (
          <p className="text-xs text-muted-foreground">
            {connected
              ? "Fill in the parameters and click Run to call this tool as your signed-in account."
              : "Connect this browser to run the tool."}
          </p>
        )}
      </div>
    </section>
  );
}

// ---------- field row with inline validation ----------

function FieldError({ id, message }: { id: string; message: string | null }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-xs text-destructive">
      {message}
    </p>
  );
}

/** Starts over when the pass is cleared, so nothing outlives the person it belongs to. */
export default function McpToolExplorer() {
  const signIn = useMcpBrowserSignIn();
  return <SignedInToolExplorer key={signIn} />;
}

function SignedInToolExplorer() {
  const [connected, setConnected] = useState<boolean>(false);
  // Local per-tool preferences set on Settings → Agent integrations.
  // Initialize with manifest defaults on BOTH server and client (this
  // renders on the public SSR'd /docs/mcp-api route, so reading
  // localStorage in the initializer would produce a hydration
  // mismatch); real browser values load in the mount effect below and
  // refresh alongside auth state so "I've connected — refresh" also
  // picks up toggles changed in another tab.
  const [localPrefs, setLocalPrefs] = useState(() => readLocalToolPreferences(null));

  useEffect(() => {
    setConnected(hasStoredToken());
    setLocalPrefs(readLocalToolPreferences());
  }, []);

  const refreshAuth = useCallback(() => {
    setConnected(hasStoredToken());
    setLocalPrefs(readLocalToolPreferences());
  }, []);

  const endpoint = `${getSupabaseOrigin()}${MCP_MANIFEST.path}`;

  // Hydrate from "last valid inputs" cache once on mount so a grower who
  // already corrected an invalid_params error doesn't retype the fix.
  const listGrowsCache = useMemo(
    () => loadLastValidInputs<{ includeArchived: boolean; growsLimit: string }>("list_grows") ?? {},
    [],
  );
  const listDiaryCache = useMemo(
    () =>
      loadLastValidInputs<{ growId: string; diaryLimit: string }>("list_recent_diary_entries") ??
      {},
    [],
  );
  const sensorCache = useMemo(
    () => loadLastValidInputs<{ tentId: string }>("get_latest_sensor_snapshot") ?? {},
    [],
  );
  const walkTargetsCache = useMemo(
    () =>
      loadLastValidInputs<{
        growId: string;
        includeInactivePlants: boolean;
        limit: string;
      }>("list_grow_walk_targets") ?? {},
    [],
  );
  const walkContextCache = useMemo(
    () =>
      loadLastValidInputs<{
        targetType: "tent" | "plant";
        targetId: string;
        lookbackHours: string;
      }>("get_grow_walk_context") ?? {},
    [],
  );

  // list_grows state
  const [includeArchived, setIncludeArchived] = useState<boolean>(
    typeof listGrowsCache.includeArchived === "boolean" ? listGrowsCache.includeArchived : false,
  );
  const [growsLimit, setGrowsLimit] = useState<string>(
    typeof listGrowsCache.growsLimit === "string" ? listGrowsCache.growsLimit : "25",
  );
  const [growsLimitTouched, setGrowsLimitTouched] = useState(false);

  // list_recent_diary_entries state
  const [growId, setGrowId] = useState<string>(
    typeof listDiaryCache.growId === "string" ? listDiaryCache.growId : "",
  );
  const [growIdTouched, setGrowIdTouched] = useState(false);
  const [diaryLimit, setDiaryLimit] = useState<string>(
    typeof listDiaryCache.diaryLimit === "string" ? listDiaryCache.diaryLimit : "10",
  );
  const [diaryLimitTouched, setDiaryLimitTouched] = useState(false);

  // get_latest_sensor_snapshot state
  const [tentId, setTentId] = useState<string>(
    typeof sensorCache.tentId === "string" ? sensorCache.tentId : "",
  );
  const [tentIdTouched, setTentIdTouched] = useState(false);

  // list_grow_walk_targets state
  const [walkGrowId, setWalkGrowId] = useState<string>(
    typeof walkTargetsCache.growId === "string" ? walkTargetsCache.growId : "",
  );
  const [walkGrowIdTouched, setWalkGrowIdTouched] = useState(false);
  const [includeInactivePlants, setIncludeInactivePlants] = useState<boolean>(
    typeof walkTargetsCache.includeInactivePlants === "boolean"
      ? walkTargetsCache.includeInactivePlants
      : false,
  );
  const [walkTargetsLimit, setWalkTargetsLimit] = useState<string>(
    typeof walkTargetsCache.limit === "string" ? walkTargetsCache.limit : "50",
  );
  const [walkTargetsLimitTouched, setWalkTargetsLimitTouched] = useState(false);

  // get_grow_walk_context state
  const [walkTargetType, setWalkTargetType] = useState<"tent" | "plant">(
    walkContextCache.targetType === "tent" ? "tent" : "plant",
  );
  const [walkTargetId, setWalkTargetId] = useState<string>(
    typeof walkContextCache.targetId === "string" ? walkContextCache.targetId : "",
  );
  const [walkTargetIdTouched, setWalkTargetIdTouched] = useState(false);
  const [walkLookbackHours, setWalkLookbackHours] = useState<string>(
    typeof walkContextCache.lookbackHours === "string" ? walkContextCache.lookbackHours : "72",
  );
  const [walkLookbackHoursTouched, setWalkLookbackHoursTouched] = useState(false);

  // Persist current form values as "last valid inputs" whenever a tool
  // returns an ok, non-error outcome — the exact fields the grower just
  // corrected, ready to pre-fill on the next visit.
  const persistOnOk = useCallback(
    (
      tool: ToolName,
      outcome: ToolCallOutcome,
      category: OutcomeCategory,
      snapshot: Record<string, unknown>,
    ) => {
      if (category !== "ok") return;
      if (outcome.status !== "ok" || outcome.result.isError) return;
      saveLastValidInputs(tool, snapshot);
    },
    [],
  );

  // Live per-field validation (always computed; shown once touched).
  const growsLimitError = validateOptionalIntInRange(growsLimit, 1, 100, "limit");
  const growIdError = validateRequiredUuid(growId, "growId");
  const diaryLimitError = validateOptionalIntInRange(diaryLimit, 1, 50, "limit");
  const tentIdError = validateRequiredUuid(tentId, "tentId");
  const walkGrowIdError = validateRequiredUuid(walkGrowId, "growId");
  const walkTargetsLimitError = validateOptionalIntInRange(walkTargetsLimit, 1, 100, "limit");
  const walkTargetIdError = validateRequiredUuid(walkTargetId, "targetId");
  const walkLookbackHoursError = validateOptionalIntInRange(
    walkLookbackHours,
    24,
    168,
    "lookbackHours",
  );

  const listGrowsErrors: FieldError[] = [];
  if (growsLimitError) {
    listGrowsErrors.push({
      id: "list-grows-limit",
      label: "Limit",
      message: growsLimitError,
    });
  }

  const listDiaryErrors: FieldError[] = [];
  if (growIdError) {
    listDiaryErrors.push({ id: "list-diary-grow", label: "Grow id", message: growIdError });
  }
  if (diaryLimitError) {
    listDiaryErrors.push({
      id: "list-diary-limit",
      label: "Limit",
      message: diaryLimitError,
    });
  }

  const sensorErrors: FieldError[] = [];
  if (tentIdError) {
    sensorErrors.push({ id: "sensor-tent", label: "Tent id", message: tentIdError });
  }

  const walkTargetsErrors: FieldError[] = [];
  if (walkGrowIdError) {
    walkTargetsErrors.push({
      id: "grow-walk-targets-grow",
      label: "Grow id",
      message: walkGrowIdError,
    });
  }
  if (walkTargetsLimitError) {
    walkTargetsErrors.push({
      id: "grow-walk-targets-limit",
      label: "Limit",
      message: walkTargetsLimitError,
    });
  }

  const walkContextErrors: FieldError[] = [];
  if (walkTargetIdError) {
    walkContextErrors.push({
      id: "grow-walk-context-target",
      label: "Target id",
      message: walkTargetIdError,
    });
  }
  if (walkLookbackHoursError) {
    walkContextErrors.push({
      id: "grow-walk-context-lookback",
      label: "Lookback hours",
      message: walkLookbackHoursError,
    });
  }

  return (
    <section
      className="space-y-5"
      aria-label="Interactive MCP tool explorer"
      data-testid="mcp-tool-explorer"
    >
      <div className="rounded-2xl border p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Try the tools</h2>
            <p className="text-sm text-muted-foreground max-w-prose">
              Run each MCP tool from this page using the browser OAuth session you minted on
              Settings → Agent integrations. Calls are made as your signed-in account and are
              RLS-scoped to your own data.
            </p>
          </div>
          {connected ? (
            <Badge variant="default" data-testid="tool-explorer-status">
              Connected in this browser
            </Badge>
          ) : (
            <Badge variant="outline" data-testid="tool-explorer-status">
              Not connected
            </Badge>
          )}
        </div>
        {!connected ? (
          <div
            className="flex flex-wrap items-center gap-3 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm"
            data-testid="tool-explorer-connect-cta"
          >
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-500" aria-hidden />
            <span className="flex-1">
              This explorer needs a browser OAuth session. Connect once from Settings → Agent
              integrations, then return here.
            </span>
            <Button asChild size="sm">
              <Link to="/settings/agent-integrations">
                <PlugZap className="mr-2 h-4 w-4" aria-hidden /> Connect this browser
              </Link>
            </Button>
            <Button size="sm" variant="outline" onClick={refreshAuth}>
              I've connected — refresh
            </Button>
          </div>
        ) : null}
      </div>

      <ToolCard
        toolName="list_grows"
        endpoint={endpoint}
        connected={connected}
        locallyEnabled={localPrefs["list_grows"] !== false}
        onAuthLost={refreshAuth}
        onRunOutcome={(outcome, category) =>
          persistOnOk("list_grows", outcome, category, { includeArchived, growsLimit })
        }
        fieldErrors={growsLimitTouched ? listGrowsErrors : []}
        onApplyArgs={(args) => {
          const nextIncludeArchived = Boolean(args.includeArchived);
          const nextGrowsLimit =
            args.limit === undefined || args.limit === null ? "" : String(args.limit);
          setIncludeArchived(nextIncludeArchived);
          setGrowsLimit(nextGrowsLimit);
          setGrowsLimitTouched(true);
          // Persist applied form values immediately so reopening the explorer
          // restores them even before a successful retry.
          saveLastValidInputs("list_grows", {
            includeArchived: nextIncludeArchived,
            growsLimit: nextGrowsLimit,
          });
        }}
        buildArgs={() => {
          const args: Record<string, unknown> = {};
          if (includeArchived) args.includeArchived = true;

          const n = coerceOptionalInt(growsLimit);
          if (n !== undefined) args.limit = n;
          return args;
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1">
            <Label htmlFor="list-grows-archived">Include archived</Label>
            <p className="text-xs text-muted-foreground">Defaults to false.</p>
          </div>
          <Switch
            id="list-grows-archived"
            checked={includeArchived}
            onCheckedChange={setIncludeArchived}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="list-grows-limit">
            Limit <span className="text-muted-foreground">(optional, 1–100)</span>
          </Label>
          <Input
            id="list-grows-limit"
            inputMode="numeric"
            value={growsLimit}
            onChange={(e) => {
              setGrowsLimit(e.target.value);
              setGrowsLimitTouched(true);
            }}
            onBlur={() => setGrowsLimitTouched(true)}
            aria-invalid={growsLimitTouched && !!growsLimitError}
            aria-describedby={
              growsLimitTouched && growsLimitError ? "list-grows-limit-error" : undefined
            }
            placeholder="25"
          />
          {growsLimitTouched ? (
            <FieldError id="list-grows-limit-error" message={growsLimitError} />
          ) : null}
        </div>
      </ToolCard>

      <ToolCard
        toolName="list_recent_diary_entries"
        endpoint={endpoint}
        connected={connected}
        locallyEnabled={localPrefs["list_recent_diary_entries"] !== false}
        onAuthLost={refreshAuth}
        onRunOutcome={(outcome, category) =>
          persistOnOk("list_recent_diary_entries", outcome, category, { growId, diaryLimit })
        }
        hasInvalidFields={Boolean(growIdError || diaryLimitError)}
        fieldErrors={[
          ...(growIdTouched && growIdError
            ? [{ id: "list-diary-grow", label: "Grow id", message: growIdError }]
            : []),
          ...(diaryLimitTouched && diaryLimitError
            ? [{ id: "list-diary-limit", label: "Limit", message: diaryLimitError }]
            : []),
        ]}
        onApplyArgs={(args) => {
          const nextGrowId = typeof args.growId === "string" ? args.growId : "";
          const nextDiaryLimit =
            args.limit === undefined || args.limit === null ? "" : String(args.limit);
          setGrowId(nextGrowId);
          setDiaryLimit(nextDiaryLimit);
          setGrowIdTouched(true);
          setDiaryLimitTouched(true);
          saveLastValidInputs("list_recent_diary_entries", {
            growId: nextGrowId,
            diaryLimit: nextDiaryLimit,
          });
        }}
        buildArgs={() => {
          const args: Record<string, unknown> = { growId: growId.trim() };
          const n = coerceOptionalInt(diaryLimit);
          if (n !== undefined) args.limit = n;
          return args;
        }}
      >
        <div className="space-y-1">
          <Label htmlFor="list-diary-grow">
            Grow id <span className="text-muted-foreground">(required UUID)</span>
          </Label>
          <Input
            id="list-diary-grow"
            value={growId}
            onChange={(e) => {
              setGrowId(e.target.value);
              setGrowIdTouched(true);
            }}
            onBlur={() => setGrowIdTouched(true)}
            aria-invalid={growIdTouched && !!growIdError}
            aria-describedby={growIdTouched && growIdError ? "list-diary-grow-error" : undefined}
            placeholder="e.g. 3f2e1a4b-…-9d2f"
            spellCheck={false}
          />
          {growIdTouched ? (
            <FieldError id="list-diary-grow-error" message={growIdError} />
          ) : (
            <p className="text-xs text-muted-foreground">
              Tip: run <code className="font-mono">list_grows</code> above to copy an id from your
              own grows.
            </p>
          )}
        </div>
        <div className="space-y-1">
          <Label htmlFor="list-diary-limit">
            Limit <span className="text-muted-foreground">(optional, 1–50)</span>
          </Label>
          <Input
            id="list-diary-limit"
            inputMode="numeric"
            value={diaryLimit}
            onChange={(e) => {
              setDiaryLimit(e.target.value);
              setDiaryLimitTouched(true);
            }}
            onBlur={() => setDiaryLimitTouched(true)}
            aria-invalid={diaryLimitTouched && !!diaryLimitError}
            aria-describedby={
              diaryLimitTouched && diaryLimitError ? "list-diary-limit-error" : undefined
            }
            placeholder="10"
          />
          {diaryLimitTouched ? (
            <FieldError id="list-diary-limit-error" message={diaryLimitError} />
          ) : null}
        </div>
      </ToolCard>

      <ToolCard
        toolName="get_latest_sensor_snapshot"
        endpoint={endpoint}
        connected={connected}
        locallyEnabled={localPrefs["get_latest_sensor_snapshot"] !== false}
        onAuthLost={refreshAuth}
        onRunOutcome={(outcome, category) =>
          persistOnOk("get_latest_sensor_snapshot", outcome, category, { tentId })
        }
        hasInvalidFields={Boolean(tentIdError)}
        fieldErrors={tentIdTouched ? sensorErrors : []}
        onApplyArgs={(args) => {
          const nextTentId = typeof args.tentId === "string" ? args.tentId : "";
          setTentId(nextTentId);
          setTentIdTouched(true);
          saveLastValidInputs("get_latest_sensor_snapshot", { tentId: nextTentId });
        }}
        buildArgs={() => ({ tentId: tentId.trim() })}
      >
        <div className="space-y-1">
          <Label htmlFor="sensor-tent">
            Tent id <span className="text-muted-foreground">(required UUID)</span>
          </Label>
          <Input
            id="sensor-tent"
            value={tentId}
            onChange={(e) => {
              setTentId(e.target.value);
              setTentIdTouched(true);
            }}
            onBlur={() => setTentIdTouched(true)}
            aria-invalid={tentIdTouched && !!tentIdError}
            aria-describedby={
              tentIdTouched && tentIdError ? "sensor-tent-error" : "sensor-tent-hint"
            }
            placeholder="e.g. 8a13c9f0-…-9d2f"
            spellCheck={false}
          />
          {tentIdTouched && tentIdError ? (
            <FieldError id="sensor-tent-error" message={tentIdError} />
          ) : (
            <p id="sensor-tent-hint" className="text-xs text-muted-foreground">
              Only <code className="font-mono">current_live=true</code> readings are current live
              telemetry — every other label stays as-is.
            </p>
          )}
        </div>
      </ToolCard>

      <ToolCard
        toolName="list_grow_walk_targets"
        endpoint={endpoint}
        connected={connected}
        locallyEnabled={localPrefs["list_grow_walk_targets"] !== false}
        onAuthLost={refreshAuth}
        onRunOutcome={(outcome, category) =>
          persistOnOk("list_grow_walk_targets", outcome, category, {
            growId: walkGrowId,
            includeInactivePlants,
            limit: walkTargetsLimit,
          })
        }
        hasInvalidFields={Boolean(walkGrowIdError || walkTargetsLimitError)}
        fieldErrors={[
          ...(walkGrowIdTouched && walkGrowIdError
            ? [{ id: "grow-walk-targets-grow", label: "Grow id", message: walkGrowIdError }]
            : []),
          ...(walkTargetsLimitTouched && walkTargetsLimitError
            ? [{ id: "grow-walk-targets-limit", label: "Limit", message: walkTargetsLimitError }]
            : []),
        ]}
        onApplyArgs={(args) => {
          const nextGrowId = typeof args.growId === "string" ? args.growId : "";
          const nextIncludeInactivePlants = Boolean(args.includeInactivePlants);
          const nextLimit =
            args.limit === undefined || args.limit === null ? "" : String(args.limit);
          setWalkGrowId(nextGrowId);
          setIncludeInactivePlants(nextIncludeInactivePlants);
          setWalkTargetsLimit(nextLimit);
          setWalkGrowIdTouched(true);
          setWalkTargetsLimitTouched(true);
          saveLastValidInputs("list_grow_walk_targets", {
            growId: nextGrowId,
            includeInactivePlants: nextIncludeInactivePlants,
            limit: nextLimit,
          });
        }}
        buildArgs={() => {
          const args: Record<string, unknown> = { growId: walkGrowId.trim() };
          if (includeInactivePlants) args.includeInactivePlants = true;
          const limit = coerceOptionalInt(walkTargetsLimit);
          if (limit !== undefined) args.limit = limit;
          return args;
        }}
      >
        <div className="space-y-1">
          <Label htmlFor="grow-walk-targets-grow">
            Grow id <span className="text-muted-foreground">(required UUID)</span>
          </Label>
          <Input
            id="grow-walk-targets-grow"
            value={walkGrowId}
            onChange={(e) => {
              setWalkGrowId(e.target.value);
              setWalkGrowIdTouched(true);
            }}
            onBlur={() => setWalkGrowIdTouched(true)}
            aria-invalid={walkGrowIdTouched && !!walkGrowIdError}
            aria-describedby={
              walkGrowIdTouched && walkGrowIdError ? "grow-walk-targets-grow-error" : undefined
            }
            placeholder="e.g. 3f2e1a4b-…-9d2f"
            spellCheck={false}
          />
          {walkGrowIdTouched ? (
            <FieldError id="grow-walk-targets-grow-error" message={walkGrowIdError} />
          ) : (
            <p className="text-xs text-muted-foreground">
              Run <code className="font-mono">list_grows</code> first to copy one of your own grow
              ids.
            </p>
          )}
        </div>
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1">
            <Label htmlFor="grow-walk-targets-inactive">Include inactive plants</Label>
            <p className="text-xs text-muted-foreground">Defaults to false.</p>
          </div>
          <Switch
            id="grow-walk-targets-inactive"
            checked={includeInactivePlants}
            onCheckedChange={setIncludeInactivePlants}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="grow-walk-targets-limit">
            Limit <span className="text-muted-foreground">(optional, 1–100)</span>
          </Label>
          <Input
            id="grow-walk-targets-limit"
            inputMode="numeric"
            value={walkTargetsLimit}
            onChange={(e) => {
              setWalkTargetsLimit(e.target.value);
              setWalkTargetsLimitTouched(true);
            }}
            onBlur={() => setWalkTargetsLimitTouched(true)}
            aria-invalid={walkTargetsLimitTouched && !!walkTargetsLimitError}
            aria-describedby={
              walkTargetsLimitTouched && walkTargetsLimitError
                ? "grow-walk-targets-limit-error"
                : undefined
            }
            placeholder="50"
          />
          {walkTargetsLimitTouched ? (
            <FieldError id="grow-walk-targets-limit-error" message={walkTargetsLimitError} />
          ) : null}
        </div>
      </ToolCard>

      <ToolCard
        toolName="get_grow_walk_context"
        endpoint={endpoint}
        connected={connected}
        locallyEnabled={localPrefs["get_grow_walk_context"] !== false}
        onAuthLost={refreshAuth}
        onRunOutcome={(outcome, category) =>
          persistOnOk("get_grow_walk_context", outcome, category, {
            targetType: walkTargetType,
            targetId: walkTargetId,
            lookbackHours: walkLookbackHours,
          })
        }
        hasInvalidFields={Boolean(walkTargetIdError || walkLookbackHoursError)}
        fieldErrors={[
          ...(walkTargetIdTouched && walkTargetIdError
            ? [{ id: "grow-walk-context-target", label: "Target id", message: walkTargetIdError }]
            : []),
          ...(walkLookbackHoursTouched && walkLookbackHoursError
            ? [
                {
                  id: "grow-walk-context-lookback",
                  label: "Lookback hours",
                  message: walkLookbackHoursError,
                },
              ]
            : []),
        ]}
        onApplyArgs={(args) => {
          const nextTargetType = args.targetType === "tent" ? "tent" : "plant";
          const nextTargetId = typeof args.targetId === "string" ? args.targetId : "";
          const nextLookbackHours =
            args.lookbackHours === undefined || args.lookbackHours === null
              ? ""
              : String(args.lookbackHours);
          setWalkTargetType(nextTargetType);
          setWalkTargetId(nextTargetId);
          setWalkLookbackHours(nextLookbackHours);
          setWalkTargetIdTouched(true);
          setWalkLookbackHoursTouched(true);
          saveLastValidInputs("get_grow_walk_context", {
            targetType: nextTargetType,
            targetId: nextTargetId,
            lookbackHours: nextLookbackHours,
          });
        }}
        buildArgs={() => {
          const args: Record<string, unknown> = {
            targetType: walkTargetType,
            targetId: walkTargetId.trim(),
          };
          const lookbackHours = coerceOptionalInt(walkLookbackHours);
          if (lookbackHours !== undefined) args.lookbackHours = lookbackHours;
          return args;
        }}
      >
        <div className="space-y-1">
          <Label htmlFor="grow-walk-context-type">Target type</Label>
          <select
            id="grow-walk-context-type"
            value={walkTargetType}
            onChange={(e) => setWalkTargetType(e.target.value === "tent" ? "tent" : "plant")}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="plant">Plant</option>
            <option value="tent">Tent</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="grow-walk-context-target">
            Target id <span className="text-muted-foreground">(required UUID)</span>
          </Label>
          <Input
            id="grow-walk-context-target"
            value={walkTargetId}
            onChange={(e) => {
              setWalkTargetId(e.target.value);
              setWalkTargetIdTouched(true);
            }}
            onBlur={() => setWalkTargetIdTouched(true)}
            aria-invalid={walkTargetIdTouched && !!walkTargetIdError}
            aria-describedby={
              walkTargetIdTouched && walkTargetIdError
                ? "grow-walk-context-target-error"
                : undefined
            }
            placeholder="e.g. b7ce1a4b-…-9d2f"
            spellCheck={false}
          />
          {walkTargetIdTouched ? (
            <FieldError id="grow-walk-context-target-error" message={walkTargetIdError} />
          ) : null}
        </div>
        <div className="space-y-1">
          <Label htmlFor="grow-walk-context-lookback">
            Lookback hours <span className="text-muted-foreground">(optional, 24–168)</span>
          </Label>
          <Input
            id="grow-walk-context-lookback"
            inputMode="numeric"
            value={walkLookbackHours}
            onChange={(e) => {
              setWalkLookbackHours(e.target.value);
              setWalkLookbackHoursTouched(true);
            }}
            onBlur={() => setWalkLookbackHoursTouched(true)}
            aria-invalid={walkLookbackHoursTouched && !!walkLookbackHoursError}
            aria-describedby={
              walkLookbackHoursTouched && walkLookbackHoursError
                ? "grow-walk-context-lookback-error"
                : undefined
            }
            placeholder="72"
          />
          {walkLookbackHoursTouched ? (
            <FieldError id="grow-walk-context-lookback-error" message={walkLookbackHoursError} />
          ) : null}
        </div>
      </ToolCard>
    </section>
  );
}
