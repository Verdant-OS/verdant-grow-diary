/**
 * SensorsTestbenchPanel — Sensors-page panel that:
 *
 *   1. Surfaces a Testbench vs Live indicator for the selected tent based
 *      on recent sensor_readings rows (read-only). Testbench-tagged data
 *      is NEVER rendered as Live.
 *   2. Lets the grower mint a tent-scoped bridge token (plaintext shown
 *      once, never persisted).
 *   3. Generates a PowerShell snippet for the Windows EcoWitt listener
 *      using the selected tent_id + (if just-minted) bridge token.
 *   4. Provides a "Send test EcoWitt payload" button that POSTs an
 *      EcoWitt-form-style sample to sensor-ingest-webhook using the
 *      just-minted bridge token (in-memory only) and renders the verbatim
 *      response.
 *
 * Safety:
 *  - Bridge token plaintext lives in local component state only. It is
 *    never logged, never persisted, never sent to analytics. Dismiss
 *    clears it.
 *  - No service_role. Auth is the bridge token Bearer header for tests.
 *  - No device control. No automation. Testbench is auditable, not live.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Copy,
  KeyRound,
  Send,
  ShieldAlert,
  Activity,
  CheckCircle2,
  XCircle,
  Server,
  Trash2,
  Terminal,
  FileJson,
  History,
  Download,
  Eye,
  Share2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/components/ui/use-toast";
import {
  classifySensorTestbench,
  buildEcowittPowerShellSnippet,
  type SensorTestbenchClassification,
} from "@/lib/sensorTestbenchIndicatorRules";
import {
  BRIDGE_TOKEN_DEFAULT_TTL_DAYS,
  bridgeTokenStatus,
  clampTtlDays,
  extractBridgeFailureCode,
  formatIngestCount,
  looksLikeBridgeToken,
  mintFailureDescription,
  sanitizeTokenName,
  type BridgeTokenRow,
} from "@/lib/bridgeTokenRules";
import {
  buildEnvMatchChecklist,
  classifySensorIngestTestResult,
} from "@/lib/sensorIngestTestResultRules";
import {
  buildCanonicalIngestPayloadValidation,
  buildCanonicalValidationA11yLabel,
  buildDiagnosticsBundleFilenamePreview,
  buildDiagnosticsBundleFiles,
  buildDiagnosticsShareModalState,
  buildCanonicalSensorIngestUrl,
  buildSensorIngestNetworkDiagnostics,
  buildDownloadFilename,
  buildPowerShellIngestTestScript,
  buildRedactedPayloadPreview,
  buildSafeResponseInspector,
  buildSensorIngestCurl,
  buildSensorIngestHistoryItem,
  buildSensorIngestTestPayload,
  buildSensorTestbenchValidationUiState,
  diagnosticsExportToJson,
  diagnosticsExportToText,
  formatSafeResponseInspectorPlainText,
  historyExportToJson,
  SENSOR_INGEST_HISTORY_MAX,
  SENSOR_DIAGNOSTICS_RUN_HISTORY_MAX,
  buildNetworkDiagnosticsDownloadFilename,
  buildNetworkDiagnosticsExportJson,
  buildSensorDiagnosticsRunHistoryEntry,
  buildSensorDiagnosticsRunHistoryFilename,
  buildSensorIngestVerifyCommands,
  buildTokenEmbeddingCopyWarningState,
  redactedResponseBodyJson,
  sensorDiagnosticsRunHistoryToJson,
  trimSensorDiagnosticsRunHistory,
  type SensorDiagnosticsRunHistoryEntry,
  type SensorIngestHistoryItem,
} from "@/lib/sensorDiagnosticsExportRules";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
// Canonical ingest URL — single source of truth. Do not concatenate in JSX.
const INGEST_URL =
  buildCanonicalSensorIngestUrl(SUPABASE_URL) ??
  `${SUPABASE_URL}/functions/v1/sensor-ingest-webhook`;

interface Props {
  tentId: string | null;
  tentName?: string | null;
}

interface TestPayloadResult {
  status: number;

  ok: boolean;
  body: unknown;
}

function indicatorBadge(c: SensorTestbenchClassification) {
  if (c.indicator === "testbench") {
    return (
      <Badge
        variant="secondary"
        data-testid="sensors-testbench-indicator"
        data-state="testbench"
        className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
      >
        EcoWitt testbench
      </Badge>
    );
  }
  if (c.indicator === "receiving") {
    return (
      <Badge
        variant="secondary"
        data-testid="sensors-testbench-indicator"
        data-state="receiving"
        className="border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300"
      >
        Receiving data — unverified source
      </Badge>
    );
  }
  if (c.indicator === "no_bridge_ingest") {
    return (
      <Badge
        variant="outline"
        data-testid="sensors-testbench-indicator"
        data-state="no_bridge_ingest"
      >
        No bridge ingest — latest reading is {c.source ?? "unlabeled"}
      </Badge>
    );
  }
  if (c.indicator === "stale") {
    return (
      <Badge variant="outline" data-testid="sensors-testbench-indicator" data-state="stale">
        Stale — no recent ingest
      </Badge>
    );
  }
  return (
    <Badge variant="outline" data-testid="sensors-testbench-indicator" data-state="none">
      No ingest yet
    </Badge>
  );
}

function relativeFromIso(iso: string | null): string {
  if (!iso) return "—";
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return new Date(iso).toLocaleString();
  const m = Math.floor(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export default function SensorsTestbenchPanel({ tentId, tentName }: Props) {
  const { toast } = useToast();
  const [rows, setRows] = useState<
    Array<{
      source: string | null;
      captured_at: string | null;
      created_at: string | null;
      raw_payload: unknown;
    }>
  >([]);
  const [ingestCount, setIngestCount] = useState<number>(0);
  const [tokenName, setTokenName] = useState("ecowitt-testbench");
  const [ttlDays, setTtlDays] = useState<number>(BRIDGE_TOKEN_DEFAULT_TTL_DAYS);
  const [reveal, setReveal] = useState<string | null>(null);
  const [minting, setMinting] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<TestPayloadResult | null>(null);
  const [tokens, setTokens] = useState<BridgeTokenRow[]>([]);
  const [history, setHistory] = useState<SensorIngestHistoryItem[]>([]);
  const [diagnosticsHistory, setDiagnosticsHistory] = useState<SensorDiagnosticsRunHistoryEntry[]>(
    [],
  );
  const [lastPayload, setLastPayload] = useState<unknown>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const validationDetailsRef = useRef<HTMLDivElement | null>(null);
  const bundleDownloadInFlight = useRef(false);

  // Reset reveal/result/history when tent changes — plaintext token must
  // never be reused across tents, and history is per-tent only.
  useEffect(() => {
    setReveal(null);
    setResult(null);
    setHistory([]);
    setDiagnosticsHistory([]);
    setLastPayload(null);
  }, [tentId]);

  useEffect(() => {
    let cancelled = false;
    if (!tentId) {
      setRows([]);
      setIngestCount(0);
      setTokens([]);
      return;
    }
    (async () => {
      const [{ data: latest }, { count }, { data: tokenRows }] = await Promise.all([
        supabase
          .from("sensor_readings")
          .select("source, captured_at, created_at, raw_payload")
          .eq("tent_id", tentId)
          .order("captured_at", { ascending: false })
          .limit(10),
        supabase
          .from("sensor_readings")
          .select("id", { count: "exact", head: true })
          .eq("tent_id", tentId),
        supabase
          .from("bridge_tokens")
          .select(
            "id, name, token_prefix, expires_at, last_used_at, first_used_at, ingest_count, revoked_at, created_at",
          )
          .eq("tent_id", tentId)
          .order("created_at", { ascending: false }),
      ]);
      if (cancelled) return;
      setRows((latest ?? []) as typeof rows);
      setIngestCount(count ?? 0);
      setTokens((tokenRows ?? []) as BridgeTokenRow[]);
    })();
    return () => {
      cancelled = true;
    };
  }, [tentId, result, minting]);

  const classification = useMemo(() => classifySensorTestbench({ rows }), [rows]);

  const activeToken = useMemo<BridgeTokenRow | null>(() => {
    const active = tokens.find((t) => bridgeTokenStatus(t) === "active");
    return active ?? tokens[0] ?? null;
  }, [tokens]);

  const envMatch = useMemo(
    () =>
      buildEnvMatchChecklist({
        supabaseUrl: SUPABASE_URL,
        ingestUrl: INGEST_URL,
        tentId,
        hasActiveToken: !!activeToken && bridgeTokenStatus(activeToken) === "active",
        tokenTentScoped: true, // tokens query is filtered by tent_id
        lastIngestAtIso: activeToken?.last_used_at ?? classification.latestAtIso,
      }),
    [tentId, activeToken, classification.latestAtIso],
  );

  const resultClass = useMemo(() => {
    if (!result) return null;
    return classifySensorIngestTestResult({
      status: result.status,
      body: result.body,
      networkError: result.status === 0,
    });
  }, [result]);

  const responseInspector = useMemo(() => {
    if (!result || !resultClass) return null;
    return buildSafeResponseInspector({
      status: result.status,
      classification: resultClass.category,
      body: result.body,
    });
  }, [result, resultClass]);

  // Validate the canonical payload we *would* send (or last sent). Gates
  // preview/copy/export buttons so we never invite operators to copy an
  // incomplete payload.
  const validationPayload = useMemo(() => {
    if (lastPayload) return lastPayload;
    if (!tentId) return null;
    return buildSensorIngestTestPayload({
      tentId,
      capturedAtIso: new Date().toISOString(),
    });
  }, [lastPayload, tentId]);

  const canonicalValidation = useMemo(
    () => buildCanonicalIngestPayloadValidation(validationPayload),
    [validationPayload],
  );
  const validationUi = useMemo(
    () =>
      buildSensorTestbenchValidationUiState({
        validation: canonicalValidation,
        hasLastTest: lastPayload !== null,
      }),
    [canonicalValidation, lastPayload],
  );
  const canonicalReady = !validationUi.actionsDisabled;
  const canonicalDisabledHint = validationUi.disabledReason;
  const bundleFilenamePreview = useMemo(
    () => buildDiagnosticsBundleFilenamePreview(new Date()),
    // Re-compute when validation flips so the displayed name refreshes when
    // the user opens the panel afresh; the actual download still builds a
    // new timestamp at click time.
    [validationUi.status],
  );
  const inspectorPlainText = useMemo(
    () => (responseInspector ? formatSafeResponseInspectorPlainText(responseInspector) : null),
    [responseInspector],
  );
  const validationAriaLabel = useMemo(
    () => buildCanonicalValidationA11yLabel({ status: validationUi.status }),
    [validationUi.status],
  );
  const networkDiagnostics = useMemo(() => {
    if (!result || !resultClass) return null;
    return buildSensorIngestNetworkDiagnostics({
      ingestUrl: INGEST_URL,
      appOrigin: typeof window !== "undefined" && window.location ? window.location.origin : null,
      httpStatus: result.status,
      classification: resultClass.category,
      errorMessage:
        result.body &&
        typeof result.body === "object" &&
        "message" in (result.body as Record<string, unknown>)
          ? String((result.body as Record<string, unknown>).message ?? "")
          : null,
      requestMethod: "POST",
      hasActiveToken: !!reveal,
      supabaseUrl: SUPABASE_URL,
    });
  }, [result, resultClass, reveal]);

  const shareModalState = useMemo(
    () =>
      buildDiagnosticsShareModalState({
        bundleFilename: bundleFilenamePreview,
        validationUi,
        lastTestResult:
          result && resultClass
            ? { http_status: result.status, classification: resultClass.category }
            : null,
        inspectorPlainText,
        networkDiagnostics,
      }),
    [
      bundleFilenamePreview,
      validationUi,
      result,
      resultClass,
      inspectorPlainText,
      networkDiagnostics,
    ],
  );

  const verifyCommands = useMemo(() => {
    const canonical = buildCanonicalSensorIngestUrl(SUPABASE_URL);
    return buildSensorIngestVerifyCommands({
      ingestUrl: canonical,
      appOrigin: typeof window !== "undefined" && window.location ? window.location.origin : null,
    });
  }, []);

  // On-screen snippet is ALWAYS placeholder-only (bridge audit gap G6): the
  // one-time reveal box is the single DOM location where the plaintext may
  // appear. The real token is embedded only at copy time, behind an
  // explicit confirmation.
  const powershellDisplay = useMemo(
    () =>
      buildEcowittPowerShellSnippet({
        tentId,
        bridgeTokenPlaintext: null,
        ingestUrl: INGEST_URL,
      }),
    [tentId],
  );

  /** Confirm-before-copy gate shared by every token-embedding artifact. */
  function confirmTokenEmbeddingCopy(artifactLabel: string): boolean {
    const warning = buildTokenEmbeddingCopyWarningState({
      hasTokenReveal: !!reveal,
      artifactLabel,
    });
    if (!warning.requiresConfirmation) return true;
    const confirmFn =
      typeof window !== "undefined" && typeof window.confirm === "function"
        ? window.confirm.bind(window)
        : null;
    return !!confirmFn && confirmFn(warning.message);
  }

  async function mint() {
    if (!tentId) return;
    setMinting(true);
    setReveal(null);
    setResult(null);
    const { data, error } = await supabase.functions.invoke("mint-bridge-token", {
      body: {
        tent_id: tentId,
        name: sanitizeTokenName(tokenName),
        ttl_days: clampTtlDays(ttlDays),
      },
    });
    setMinting(false);
    if (error || !data?.ok || !looksLikeBridgeToken(data?.token ?? "")) {
      // Fixed calm copy only (bridge audit gap G6): server/transport error
      // text never renders on the reveal surface. Non-2xx responses carry
      // the reason code on error.context, not data.
      toast({
        title: "Mint failed",
        description: mintFailureDescription(extractBridgeFailureCode(error, data)),
        variant: "destructive",
      });
      return;
    }
    setReveal(data.token as string);
  }

  async function sendTestPayload() {
    if (!tentId || !reveal) return;
    setSending(true);
    setResult(null);
    const capturedAt = new Date().toISOString();
    const payload = buildSensorIngestTestPayload({
      tentId,
      capturedAtIso: capturedAt,
    });
    setLastPayload(payload);
    const idempotencyKey = `testbench-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    let res: Response | null = null;
    let body: unknown = null;
    let status = 0;
    let networkError = false;
    try {
      res = await fetch(INGEST_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${reveal}`,
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify(payload),
      });
      status = res.status;
      try {
        body = await res.json();
      } catch {
        body = { error: "non_json_response" };
      }
    } catch (err) {
      networkError = true;
      body = { error: "network_error", message: (err as Error).message };
    }
    setSending(false);
    setResult({ status, ok: !!res?.ok, body });
    // Append to local history (newest first, capped). History items do not
    // store Authorization headers or plaintext tokens.
    const classification = classifySensorIngestTestResult({ status, body, networkError });
    const item = buildSensorIngestHistoryItem({
      attempted_at: capturedAt,
      request_url: INGEST_URL,
      idempotency_key: idempotencyKey,
      http_status: status,
      body,
      classification,
    });
    setHistory((prev) => [item, ...prev].slice(0, SENSOR_INGEST_HISTORY_MAX));

    // Append a redacted diagnostics-run entry alongside the ingest history.
    const diagForHistory = buildSensorIngestNetworkDiagnostics({
      ingestUrl: INGEST_URL,
      appOrigin: typeof window !== "undefined" && window.location ? window.location.origin : null,
      httpStatus: status,
      classification: classification.category,
      errorMessage:
        body && typeof body === "object" && "message" in (body as Record<string, unknown>)
          ? String((body as Record<string, unknown>).message ?? "")
          : null,
      requestMethod: "POST",
      hasActiveToken: !!reveal,
      supabaseUrl: SUPABASE_URL,
    });
    const diagEntry = buildSensorDiagnosticsRunHistoryEntry({
      attemptedAt: capturedAt,
      httpStatus: status,
      classification: classification.category,
      diagnostics: diagForHistory,
    });
    setDiagnosticsHistory((prev) => trimSensorDiagnosticsRunHistory([diagEntry, ...prev]));
  }

  async function safeCopy(text: string, label: string) {
    try {
      if (!navigator.clipboard?.writeText) {
        toast({
          title: "Clipboard unavailable — select and copy manually.",
          variant: "destructive",
        });
        return;
      }
      await navigator.clipboard.writeText(text);
      toast({ title: `${label} copied` });
    } catch {
      toast({
        title: "Clipboard unavailable — select and copy manually.",
        variant: "destructive",
      });
    }
  }

  async function copyRedactedInspector() {
    if (!inspectorPlainText) return;
    try {
      if (!navigator.clipboard?.writeText) {
        toast({
          title: "Could not copy diagnostics summary. You can select and copy manually.",
          variant: "destructive",
        });
        return;
      }
      await navigator.clipboard.writeText(inspectorPlainText);
      toast({
        title: "Copied redacted diagnostics summary.",
        description: "Sensitive values were redacted.",
      });
    } catch {
      toast({
        title: "Could not copy diagnostics summary. You can select and copy manually.",
        variant: "destructive",
      });
    }
  }

  async function copyShareSummary() {
    try {
      if (!navigator.clipboard?.writeText) {
        toast({
          title: "Could not copy diagnostics summary. You can select and copy manually.",
          variant: "destructive",
        });
        return;
      }
      await navigator.clipboard.writeText(shareModalState.supportSummary);
      toast({
        title: "Copied support-ready diagnostics summary.",
        description: "Sensitive values were redacted.",
      });
    } catch {
      toast({
        title: "Could not copy diagnostics summary. You can select and copy manually.",
        variant: "destructive",
      });
    }
  }

  function focusValidationDetails() {
    const el = validationDetailsRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.focus({ preventScroll: true });
  }

  async function copyPowerShell() {
    // The copied listener snippet (unlike the placeholder-only display)
    // embeds the revealed token — same confirmation gate as the other
    // token-embedding artifacts.
    if (!confirmTokenEmbeddingCopy("PowerShell listener config")) return;
    const cmd = buildEcowittPowerShellSnippet({
      tentId,
      bridgeTokenPlaintext: reveal,
      ingestUrl: INGEST_URL,
    });
    await safeCopy(cmd, "PowerShell snippet");
  }

  function downloadNetworkDiagnosticsJson() {
    if (!networkDiagnostics) return;
    const now = new Date();
    const json = buildNetworkDiagnosticsExportJson({
      generatedAt: now.toISOString(),
      diagnostics: networkDiagnostics,
      lastTestResult:
        result && resultClass
          ? { http_status: result.status, classification: resultClass.category }
          : null,
    });
    downloadBlob(json, "application/json", buildNetworkDiagnosticsDownloadFilename(now));
    toast({
      title: "Downloaded network diagnostics JSON",
      description: "Sensitive values were redacted.",
    });
  }

  function downloadDiagnosticsRunHistoryJson() {
    if (diagnosticsHistory.length === 0) return;
    const now = new Date();
    const json = sensorDiagnosticsRunHistoryToJson(diagnosticsHistory, now.toISOString());
    downloadBlob(json, "application/json", buildSensorDiagnosticsRunHistoryFilename(now));
  }

  function clearDiagnosticsHistory() {
    setDiagnosticsHistory([]);
  }

  function buildDiagnosticsPayload() {
    return {
      generated_at: new Date().toISOString(),
      supabase_url: SUPABASE_URL ?? null,
      ingest_url: INGEST_URL,
      tent_id: tentId,
      tent_name: tentName ?? null,
      token: activeToken
        ? {
            token_prefix: activeToken.token_prefix,
            name: activeToken.name,
            status: bridgeTokenStatus(activeToken),
            last_used_at: activeToken.last_used_at,
            ingest_count: activeToken.ingest_count,
            expires_at: activeToken.expires_at,
          }
        : null,
      env_match: envMatch,
      latest_test_result:
        result && resultClass
          ? {
              attempted_at: history[0]?.attempted_at ?? new Date().toISOString(),
              http_status: result.status,
              classification: resultClass.category,
              headline: resultClass.headline,
              body: result.body,
            }
          : null,
    };
  }

  async function copyDiagnosticsJson() {
    await safeCopy(diagnosticsExportToJson(buildDiagnosticsPayload()), "Diagnostics JSON");
  }

  async function copyDiagnosticsText() {
    await safeCopy(diagnosticsExportToText(buildDiagnosticsPayload()), "Diagnostics text");
  }

  async function copyCurl() {
    // Same confirm gate as the PowerShell paths: the copied command embeds
    // the revealed token (previously it copied silently — audit gap G6).
    if (!confirmTokenEmbeddingCopy("curl command")) return;
    const cmd = buildSensorIngestCurl({
      ingestUrl: INGEST_URL,
      tentId,
      bridgeTokenPlaintext: reveal,
      idempotencyKey: `testbench-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      capturedAtIso: new Date().toISOString(),
    });
    await safeCopy(cmd, "curl command");
  }

  async function copyPowerShellIngest() {
    // Warn-and-confirm only when the one-time token reveal is in memory —
    // the script will embed the real token. If reveal is absent the
    // snippet is already token-free and copies without prompting.
    if (!confirmTokenEmbeddingCopy("PowerShell ingest script")) return;
    const cmd = buildPowerShellIngestTestScript({
      ingestUrl: INGEST_URL,
      tentId,
      bridgeTokenPlaintext: reveal,
      idempotencyKey: `testbench-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      capturedAtIso: new Date().toISOString(),
    });
    await safeCopy(cmd, "PowerShell ingest test");
  }

  function buildHistoryPayload() {
    return {
      generated_at: new Date().toISOString(),
      tent_id: tentId,
      tent_name: tentName ?? null,
      ingest_url: INGEST_URL,
      items: history,
    };
  }

  async function copyHistoryJson() {
    await safeCopy(historyExportToJson(buildHistoryPayload()), "History JSON");
  }

  function downloadBlob(content: string, mime: string, filename: string) {
    if (typeof window === "undefined") return;
    try {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      // Revoke after the click handler microtask so the download starts.
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch {
      toast({
        title: "Download unavailable — copy the content instead.",
        variant: "destructive",
      });
    }
  }

  function downloadDiagnosticsJson() {
    downloadBlob(
      diagnosticsExportToJson(buildDiagnosticsPayload()),
      "application/json",
      buildDownloadFilename("verdant-sensor-diagnostics", "json", new Date()),
    );
  }

  function downloadDiagnosticsText() {
    downloadBlob(
      diagnosticsExportToText(buildDiagnosticsPayload()),
      "text/plain",
      buildDownloadFilename("verdant-sensor-diagnostics", "txt", new Date()),
    );
  }

  function downloadHistoryJson() {
    downloadBlob(
      historyExportToJson(buildHistoryPayload()),
      "application/json",
      buildDownloadFilename("verdant-sensor-ingest-history", "json", new Date()),
    );
  }

  async function downloadDiagnosticsBundle() {
    if (typeof window === "undefined") return;
    if (bundleDownloadInFlight.current) return;
    bundleDownloadInFlight.current = true;
    try {
      const files = buildDiagnosticsBundleFiles({
        diagnosticsJson: diagnosticsExportToJson(buildDiagnosticsPayload()),
        diagnosticsText: diagnosticsExportToText(buildDiagnosticsPayload()),
        historyJson: historyExportToJson(buildHistoryPayload()),
      });
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      for (const f of files) zip.file(f.name, f.content);
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = buildDiagnosticsBundleFilenamePreview(new Date());

      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch {
      toast({
        title: "Bundle download unavailable — copy individual exports instead.",
        variant: "destructive",
      });
    } finally {
      bundleDownloadInFlight.current = false;
    }
  }

  function clearHistory() {
    setHistory([]);
  }

  if (!tentId) {
    return null;
  }

  return (
    <div className="glass rounded-2xl p-4 mt-4" data-testid="sensors-testbench-panel">
      <div className="flex items-center gap-2 mb-1">
        <Activity className="size-4 text-muted-foreground" />
        <h2 className="font-display font-semibold">EcoWitt testbench &amp; setup</h2>
      </div>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        {indicatorBadge(classification)}
        <span className="text-xs text-muted-foreground" data-testid="sensors-testbench-last-ingest">
          Last ingest: {relativeFromIso(classification.latestAtIso)}
        </span>
        <span
          className="text-xs text-muted-foreground"
          data-testid="sensors-testbench-ingest-count"
        >
          · {ingestCount} ingest{ingestCount === 1 ? "" : "s"}
        </span>
        {classification.source && (
          <span className="text-xs text-muted-foreground">· source: {classification.source}</span>
        )}
        {classification.vendor && (
          <span className="text-xs text-muted-foreground" data-testid="sensors-testbench-vendor">
            · vendor: {classification.vendor}
          </span>
        )}
      </div>
      <p className="text-xs text-muted-foreground mb-3">
        Testbench data is auditable but is <strong>not</strong> production live sensor state.
        Promote to live by minting a production bridge token and pointing your real EcoWitt gateway
        at this tent.
      </p>

      {/* Environment diagnostics — proves the app, endpoint, tent, and token
          are all scoped to the same Lovable Cloud project. */}
      <div
        className="rounded-lg border border-border/60 p-3 mb-3"
        data-testid="sensors-diagnostics"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <Server className="size-4 text-muted-foreground" />
            <div className="text-sm font-medium">Environment diagnostics</div>
          </div>
          <div className="flex gap-1">
            <Button
              size="sm"
              variant="outline"
              onClick={copyDiagnosticsJson}
              data-testid="sensors-diag-copy-json"
            >
              <FileJson className="size-3 mr-1" /> JSON
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={copyDiagnosticsText}
              data-testid="sensors-diag-copy-text"
            >
              <Copy className="size-3 mr-1" /> Text
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={copyCurl}
              disabled={!canonicalReady}
              data-testid="sensors-diag-copy-curl"
              title={
                canonicalReady
                  ? "Contains token if copied during reveal. Do not paste into chat, screenshots, or git."
                  : (canonicalDisabledHint ?? undefined)
              }
            >
              <Terminal className="size-3 mr-1" /> curl
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={copyPowerShellIngest}
              disabled={!canonicalReady}
              data-testid="sensors-diag-copy-powershell-ingest"
              title={
                canonicalReady
                  ? "Contains token if copied during reveal. Confirmation required when token is revealed."
                  : (canonicalDisabledHint ?? undefined)
              }
            >
              <Terminal className="size-3 mr-1" /> PowerShell
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={downloadDiagnosticsJson}
              data-testid="sensors-diag-download-json"
            >
              <Download className="size-3 mr-1" /> .json
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={downloadDiagnosticsText}
              data-testid="sensors-diag-download-text"
            >
              <Download className="size-3 mr-1" /> .txt
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={downloadDiagnosticsBundle}
              disabled={!canonicalReady}
              data-testid="sensors-diag-download-bundle"
              title={
                canonicalReady
                  ? "Download diagnostics + history as one .zip — client-side only."
                  : (canonicalDisabledHint ?? undefined)
              }
            >
              <Download className="size-3 mr-1" /> bundle
            </Button>
          </div>
        </div>

        <p className="text-[11px] text-muted-foreground mb-1">
          Exports contain safe identity only. The curl and PowerShell buttons include the bridge
          token only while the one-time reveal is in memory — do not paste them into chat,
          screenshots, or git. Revoke any token that leaks.
        </p>
        <p
          className="text-[11px] text-muted-foreground mb-2 font-mono"
          data-testid="sensors-diag-bundle-filename-preview"
        >
          bundle filename: {bundleFilenamePreview}
        </p>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs">
          <dt className="text-muted-foreground">App Supabase URL</dt>
          <dd className="font-mono break-all" data-testid="sensors-diag-supabase-url">
            {SUPABASE_URL || "—"}
          </dd>
          <dt className="text-muted-foreground">Ingest endpoint</dt>
          <dd className="font-mono break-all" data-testid="sensors-diag-ingest-url">
            {INGEST_URL}
          </dd>
          <dt className="text-muted-foreground">Selected tent</dt>
          <dd className="font-mono break-all" data-testid="sensors-diag-tent-uuid">
            {tentName ? `${tentName} · ` : ""}
            {tentId}
          </dd>
          <dt className="text-muted-foreground">Bridge token</dt>
          <dd data-testid="sensors-diag-token-identity">
            {activeToken ? (
              <span>
                <span className="font-mono">{activeToken.token_prefix}…</span>{" "}
                <span className="text-muted-foreground">({activeToken.name})</span>{" "}
                <Badge
                  variant="outline"
                  className="ml-1 text-[10px]"
                  data-testid="sensors-diag-token-status"
                  data-state={bridgeTokenStatus(activeToken)}
                >
                  {bridgeTokenStatus(activeToken)}
                </Badge>
              </span>
            ) : (
              <span className="text-amber-600 dark:text-amber-400">
                No bridge token minted for this tent
              </span>
            )}
          </dd>
          <dt className="text-muted-foreground">Token last used</dt>
          <dd data-testid="sensors-diag-token-last-used">
            {activeToken?.last_used_at
              ? `${relativeFromIso(activeToken.last_used_at)} (${activeToken.last_used_at})`
              : "—"}
          </dd>
          <dt className="text-muted-foreground">Token ingest count</dt>
          <dd data-testid="sensors-diag-token-ingest-count">
            {activeToken ? formatIngestCount(activeToken.ingest_count) : "—"}
          </dd>
        </dl>

        <div className="mt-3 border-t border-border/40 pt-2">
          <div className="text-xs font-medium mb-1">Environment match</div>
          <ul className="space-y-1" data-testid="sensors-diag-env-match">
            {envMatch.map((item) => (
              <li
                key={item.key}
                className="flex items-start gap-1.5 text-[11px]"
                data-testid={`sensors-diag-env-match-${item.key}`}
                data-ok={item.ok ? "true" : "false"}
              >
                {item.ok ? (
                  <CheckCircle2 className="size-3 mt-0.5 shrink-0 text-emerald-600" />
                ) : (
                  <XCircle className="size-3 mt-0.5 shrink-0 text-amber-600" />
                )}
                <span>
                  <span className={item.ok ? "" : "text-amber-700 dark:text-amber-300"}>
                    {item.label}
                  </span>
                  {item.hint && <span className="text-muted-foreground"> — {item.hint}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="rounded-lg border border-border/60 p-3 mb-3">
        <div className="flex items-center gap-2 mb-2">
          <KeyRound className="size-4 text-muted-foreground" />
          <div className="text-sm font-medium">Mint a testbench bridge token</div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 mb-2">
          <Input
            aria-label="Token name"
            value={tokenName}
            onChange={(e) => setTokenName(e.target.value)}
            maxLength={60}
            className="sm:max-w-xs"
          />
          <Input
            aria-label="Expires in days"
            type="number"
            min={1}
            max={365}
            value={ttlDays}
            onChange={(e) => setTtlDays(Number(e.target.value))}
            className="sm:max-w-[120px]"
          />
          <Button onClick={mint} disabled={minting} data-testid="sensors-testbench-mint-btn">
            {minting ? "Minting…" : "Mint token"}
          </Button>
        </div>
        {reveal && (
          <div
            className="rounded-md border border-primary/40 bg-primary/5 p-2 mb-2"
            role="alert"
            data-testid="sensors-testbench-token-reveal"
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="text-xs font-medium">New token — shown once, copy now</div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setReveal(null)}
                data-testid="sensors-testbench-token-dismiss"
              >
                Dismiss
              </Button>
            </div>
            <code className="text-xs break-all select-all">{reveal}</code>
            <p className="text-[11px] text-muted-foreground mt-1 flex items-start gap-1">
              <ShieldAlert className="size-3 mt-0.5 shrink-0" />
              Do not paste this token into chats, screenshots, or git. If it leaks, revoke it from
              the tent detail page. Dismiss clears it from this page.
            </p>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-border/60 p-3 mb-3">
        <div className="flex items-center justify-between mb-2 gap-2">
          <div className="text-sm font-medium">Windows EcoWitt listener — PowerShell config</div>
          <Button size="sm" variant="outline" onClick={copyPowerShell}>
            <Copy className="size-3 mr-1" /> Copy
          </Button>
        </div>
        <pre
          className="text-[11px] bg-muted/40 rounded p-2 overflow-x-auto whitespace-pre"
          data-testid="sensors-testbench-powershell"
        >
          {powershellDisplay}
        </pre>
        <p className="text-[11px] text-muted-foreground mt-1">
          The preview above never shows your token. Copy embeds the revealed token (with a
          confirmation) while the one-time reveal is on screen.
        </p>
        <p className="text-[11px] text-muted-foreground mt-2">
          EcoWitt gateway settings: <strong>Protocol</strong> Ecowitt · <strong>Host</strong> your
          PC IP · <strong>Port</strong> 8787 · <strong>Path</strong> /ecowitt. Tent:{" "}
          {tentName ?? tentId}.
        </p>
      </div>

      <div className="rounded-lg border border-border/60 p-3">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="text-sm font-medium">Send a test EcoWitt payload</div>
          <Button
            size="sm"
            onClick={sendTestPayload}
            disabled={!reveal || sending}
            data-testid="sensors-testbench-send-btn"
          >
            <Send className="size-3 mr-1" />
            {sending ? "Sending…" : "Send test payload"}
          </Button>
        </div>
        {!reveal && (
          <p className="text-xs text-muted-foreground">
            Mint a token above to enable the test send. Test payloads are tagged
            <code className="mx-1">vendor=ecowitt_windows_testbench</code> and
            <code className="mx-1">metadata.confidence=test</code> — they will appear as testbench,
            not live.
          </p>
        )}
        {result && resultClass && (
          <div
            className="mt-2 text-xs"
            data-testid="sensors-testbench-result"
            data-status={result.status}
            data-ok={result.ok ? "true" : "false"}
            data-category={resultClass.category}
          >
            <div
              className={`font-medium mb-1 ${resultClass.isSuccess ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"}`}
              data-testid="sensors-testbench-result-headline"
            >
              {resultClass.headline}
            </div>
            <div
              className="text-muted-foreground mb-2"
              data-testid="sensors-testbench-result-detail"
            >
              {resultClass.detail}
            </div>
            <pre className="bg-muted/40 rounded p-2 overflow-x-auto whitespace-pre-wrap break-words">
              {redactedResponseBodyJson(result.body)}
            </pre>
          </div>
        )}

        {responseInspector && (
          <div
            className="mt-3 border-t border-border/40 pt-2 text-xs"
            data-testid="sensors-testbench-response-inspector"
            data-kind={responseInspector.kind}
            data-status={responseInspector.http_status}
            data-classification={responseInspector.classification}
          >
            <div className="font-medium mb-1 flex flex-wrap items-center gap-2">
              <Eye className="size-3" />
              Response inspector
              <Badge variant="outline" className="text-[10px]">
                HTTP {responseInspector.http_status}
              </Badge>
              <Badge variant="outline" className="text-[10px]">
                {responseInspector.classification}
              </Badge>
              <Badge variant="outline" className="text-[10px]">
                {responseInspector.kind}
              </Badge>
              <Button
                size="sm"
                variant="outline"
                className="ml-auto h-7 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                onClick={copyRedactedInspector}
                disabled={!inspectorPlainText}
                data-testid="sensors-testbench-response-inspector-copy"
                aria-label="Copy redacted response inspector summary"
                title={
                  inspectorPlainText
                    ? "Copy the redacted inspector output for support. Sensitive values are redacted."
                    : "Run a test to enable inspector copy."
                }
              >
                <Copy className="size-3 mr-1" /> Copy redacted
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                onClick={() => setShareOpen(true)}
                data-testid="sensors-testbench-share-open"
                aria-label="Open share diagnostics modal"
                title="Open a support-ready share view of these diagnostics."
              >
                <Share2 className="size-3 mr-1" /> Share diagnostics
              </Button>
            </div>
            {responseInspector.note && (
              <div className="text-muted-foreground mb-1">{responseInspector.note}</div>
            )}
            {responseInspector.fields.length > 0 && (
              <ul
                className="font-mono text-[11px] bg-muted/40 rounded p-2 space-y-0.5"
                data-testid="sensors-testbench-response-inspector-fields"
              >
                {responseInspector.fields.map((f, i) => (
                  <li
                    key={`${f.path}-${i}`}
                    className="flex flex-wrap gap-x-2"
                    data-testid="sensors-testbench-response-inspector-field"
                    data-path={f.path}
                    data-redacted={f.redacted ? "true" : "false"}
                  >
                    <span className="text-muted-foreground">{f.path}</span>
                    <span className="text-muted-foreground">({f.type})</span>
                    <span className={f.redacted ? "text-amber-700 dark:text-amber-300" : ""}>
                      {f.preview}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-2">
              <a
                href="#canonical-ingest-validation-details"
                className="inline-flex items-center text-[11px] underline text-muted-foreground rounded focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                data-testid="sensors-testbench-result-readiness-badge"
                data-status={validationUi.status}
                aria-label={validationAriaLabel}
                onClick={(e) => {
                  e.preventDefault();
                  focusValidationDetails();
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    focusValidationDetails();
                  }
                }}
              >
                Canonical payload:{" "}
                <Badge
                  variant="outline"
                  className={
                    validationUi.badgeTone === "ready"
                      ? "ml-1 text-[10px] text-emerald-700 dark:text-emerald-300 border-emerald-500/40"
                      : validationUi.badgeTone === "warn"
                        ? "ml-1 text-[10px] text-amber-700 dark:text-amber-300 border-amber-500/40"
                        : "ml-1 text-[10px]"
                  }
                >
                  {validationUi.statusLabel}
                </Badge>
              </a>
            </div>
          </div>
        )}

        {networkDiagnostics && networkDiagnostics.status !== "not_applicable" && (
          <div
            className="mt-3 border border-amber-500/40 bg-amber-50/40 dark:bg-amber-900/10 rounded p-2 text-xs"
            data-testid="sensors-testbench-network-diagnostics"
            data-status={networkDiagnostics.status}
          >
            <div className="font-medium mb-1 flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="text-[10px]">
                Network diagnostics
              </Badge>
              <span data-testid="sensors-testbench-network-diagnostics-title">
                {networkDiagnostics.title}
              </span>
            </div>
            <p
              className="text-muted-foreground mb-2"
              data-testid="sensors-testbench-network-diagnostics-summary"
            >
              {networkDiagnostics.summary}
            </p>
            <div className="grid gap-1 mb-2 font-mono text-[11px]">
              <div>
                <span className="text-muted-foreground">resolved ingest URL:</span>{" "}
                <span data-testid="sensors-testbench-network-diagnostics-endpoint">
                  {networkDiagnostics.resolvedEndpoint}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">browser origin:</span>{" "}
                <span data-testid="sensors-testbench-network-diagnostics-origin">
                  {networkDiagnostics.appOrigin}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">expected canonical URL:</span>{" "}
                <span data-testid="sensors-testbench-network-diagnostics-canonical">
                  {networkDiagnostics.canonicalIngestUrl}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">canonical URL match:</span>{" "}
                <span
                  data-testid="sensors-testbench-network-diagnostics-canonical-match"
                  data-match={networkDiagnostics.canonicalUrlMatch}
                >
                  {networkDiagnostics.canonicalUrlMatch}
                </span>
              </div>
              {networkDiagnostics.canonicalMismatchExplanation && (
                <div
                  className="text-amber-700 dark:text-amber-300"
                  data-testid="sensors-testbench-network-diagnostics-canonical-explanation"
                >
                  {networkDiagnostics.canonicalMismatchExplanation}
                </div>
              )}
              <div>
                <span className="text-muted-foreground">CORS OPTIONS headers:</span>{" "}
                <span
                  data-testid="sensors-testbench-network-diagnostics-cors-options"
                  data-state={networkDiagnostics.cors.optionsHeaders}
                >
                  {networkDiagnostics.cors.optionsHeaders}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">CORS POST headers:</span>{" "}
                <span
                  data-testid="sensors-testbench-network-diagnostics-cors-post"
                  data-state={networkDiagnostics.cors.postHeaders}
                >
                  {networkDiagnostics.cors.postHeaders}
                </span>
              </div>
              <div
                className="text-muted-foreground"
                data-testid="sensors-testbench-network-diagnostics-cors-explanation"
              >
                {networkDiagnostics.cors.explanation}
              </div>
            </div>
            {networkDiagnostics.evidence.length > 0 && (
              <div className="mb-2">
                <div className="text-muted-foreground mb-1">Evidence</div>
                <ul
                  className="list-disc pl-4 space-y-0.5"
                  data-testid="sensors-testbench-network-diagnostics-evidence"
                >
                  {networkDiagnostics.evidence.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
            )}
            {networkDiagnostics.recommendedChecks.length > 0 && (
              <div>
                <div className="text-muted-foreground mb-1">Recommended checks</div>
                <ul
                  className="list-disc pl-4 space-y-0.5"
                  data-testid="sensors-testbench-network-diagnostics-checks"
                >
                  {networkDiagnostics.recommendedChecks.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-2 flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={downloadNetworkDiagnosticsJson}
                data-testid="sensors-testbench-network-diagnostics-download"
              >
                Download network diagnostics JSON
              </Button>
            </div>
          </div>
        )}

        {/* How to verify — safe curl commands. Token is always a placeholder. */}
        {verifyCommands.available && (
          <div
            className="mt-3 border border-border/40 rounded p-2 text-xs"
            data-testid="sensors-testbench-verify-commands"
          >
            <div className="font-medium mb-1 flex items-center gap-2">
              <Badge variant="outline" className="text-[10px]">
                How to verify
              </Badge>
              <span>Safe curl commands (placeholders only)</span>
            </div>
            <p
              className="text-amber-700 dark:text-amber-300 mb-2"
              data-testid="sensors-testbench-verify-commands-note"
            >
              {verifyCommands.note}
            </p>
            <div className="mb-2">
              <div className="text-muted-foreground mb-1">OPTIONS preflight check</div>
              <pre
                className="bg-muted/40 rounded p-2 overflow-x-auto whitespace-pre"
                data-testid="sensors-testbench-verify-options"
              >
                {verifyCommands.options}
              </pre>
              <div className="mt-1 flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => safeCopy(verifyCommands.options, "OPTIONS curl")}
                  data-testid="sensors-testbench-verify-options-copy"
                >
                  Copy OPTIONS
                </Button>
              </div>
            </div>
            <div>
              <div className="text-muted-foreground mb-1">POST with placeholder token</div>
              <pre
                className="bg-muted/40 rounded p-2 overflow-x-auto whitespace-pre"
                data-testid="sensors-testbench-verify-post"
              >
                {verifyCommands.post}
              </pre>
              <div className="mt-1 flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => safeCopy(verifyCommands.post, "POST curl (placeholder token)")}
                  data-testid="sensors-testbench-verify-post-copy"
                >
                  Copy POST
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Diagnostics run history — last 10 Send-test results (redacted). */}
        {diagnosticsHistory.length > 0 && (
          <div
            className="mt-3 border border-border/40 rounded p-2 text-xs"
            data-testid="sensors-testbench-diagnostics-history"
          >
            <div className="flex items-center justify-between mb-1">
              <div className="font-medium flex items-center gap-2">
                <Badge variant="outline" className="text-[10px]">
                  Diagnostics history
                </Badge>
                <span className="text-muted-foreground">
                  Last {diagnosticsHistory.length} of {SENSOR_DIAGNOSTICS_RUN_HISTORY_MAX}
                </span>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={downloadDiagnosticsRunHistoryJson}
                  data-testid="sensors-testbench-diagnostics-history-download"
                >
                  Download JSON
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearDiagnosticsHistory}
                  data-testid="sensors-testbench-diagnostics-history-clear"
                >
                  Clear history
                </Button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] font-mono">
                <thead className="text-muted-foreground">
                  <tr className="text-left">
                    <th className="pr-2">time</th>
                    <th className="pr-2">HTTP</th>
                    <th className="pr-2">classification</th>
                    <th className="pr-2">URL match</th>
                    <th className="pr-2">CORS opt</th>
                    <th className="pr-2">CORS post</th>
                    <th>status</th>
                  </tr>
                </thead>
                <tbody>
                  {diagnosticsHistory.map((e, i) => (
                    <tr key={i} data-testid="sensors-testbench-diagnostics-history-row">
                      <td className="pr-2">{relativeFromIso(e.attempted_at)}</td>
                      <td className="pr-2">{e.http_status}</td>
                      <td className="pr-2">{e.classification}</td>
                      <td className="pr-2">{e.canonical_url_match}</td>
                      <td className="pr-2">{e.cors_options}</td>
                      <td className="pr-2">{e.cors_post}</td>
                      <td>{e.diagnostics_status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Canonical payload validation summary — view-model driven. */}
        <div
          className="mt-3 border-t border-border/40 pt-2 text-xs rounded focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          id="canonical-ingest-validation-details"
          ref={validationDetailsRef}
          tabIndex={-1}
          data-testid="sensors-testbench-canonical-validation"
          data-ready={canonicalReady ? "true" : "false"}
          data-status={validationUi.status}
          aria-label={validationAriaLabel}
        >
          {/* Back-compat alias for legacy in-page anchor */}
          <span id="sensors-testbench-canonical-validation" className="sr-only" />
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="font-medium">Canonical payload</span>
            <Badge
              variant="outline"
              className={
                validationUi.badgeTone === "ready"
                  ? "text-emerald-700 dark:text-emerald-300 border-emerald-500/40"
                  : validationUi.badgeTone === "warn"
                    ? "text-amber-700 dark:text-amber-300 border-amber-500/40"
                    : ""
              }
              data-testid="sensors-testbench-canonical-validation-badge"
              data-tone={validationUi.badgeTone}
              aria-label={validationAriaLabel}
            >
              {validationUi.statusLabel}
            </Badge>
            <span className="text-muted-foreground">
              {canonicalValidation.readingsCount} reading
              {canonicalValidation.readingsCount === 1 ? "" : "s"}
            </span>
          </div>

          {validationUi.emptyStateMessage && (
            <p
              className="text-muted-foreground mb-2"
              data-testid="sensors-testbench-canonical-empty"
            >
              {validationUi.emptyStateMessage}
            </p>
          )}

          {/* Ordered summary: missing → invalid → optional → present. */}
          <div className="space-y-1 text-[11px]">
            <div data-testid="sensors-testbench-canonical-missing">
              <span className="text-muted-foreground">missing: </span>
              {validationUi.summary.missing.length === 0 ? (
                <span>—</span>
              ) : (
                <span>
                  {validationUi.summary.missing.map((m) => `${m.label} (${m.reason})`).join(", ")}
                </span>
              )}
            </div>
            <div data-testid="sensors-testbench-canonical-invalid">
              <span className="text-muted-foreground">invalid: </span>
              {validationUi.summary.invalid.length === 0 ? (
                <span>—</span>
              ) : (
                <span>
                  {validationUi.summary.invalid.map((i) => `${i.label}: ${i.reason}`).join("; ")}
                </span>
              )}
            </div>
            <div data-testid="sensors-testbench-canonical-optional">
              <span className="text-muted-foreground">optional: </span>
              <span>{validationUi.summary.optional.join(", ") || "—"}</span>
            </div>
            <div data-testid="sensors-testbench-canonical-present">
              <span className="text-muted-foreground">present: </span>
              <span>{validationUi.summary.present.join(", ") || "—"}</span>
            </div>
          </div>

          {validationUi.disabledReason && (
            <p
              className="mt-1 text-amber-700 dark:text-amber-300"
              data-testid="sensors-testbench-canonical-helper"
            >
              {validationUi.disabledReason}
            </p>
          )}
        </div>

        <details
          className="mt-3 border-t border-border/40 pt-2 text-xs"
          data-testid="sensors-testbench-payload-preview"
        >
          <summary className="cursor-pointer font-medium flex items-center gap-1">
            <Eye className="size-3" />
            Canonical ingest payload used for last test
          </summary>
          {validationUi.status === "not_ready" ? (
            <p
              className="text-amber-700 dark:text-amber-300 mt-2"
              data-testid="sensors-testbench-payload-preview-blocked"
            >
              {validationUi.disabledReason}
            </p>
          ) : lastPayload ? (
            <pre
              className="bg-muted/40 rounded p-2 mt-2 overflow-x-auto whitespace-pre-wrap break-words"
              data-testid="sensors-testbench-payload-preview-body"
            >
              {buildRedactedPayloadPreview(lastPayload)}
            </pre>
          ) : (
            <p
              className="text-muted-foreground mt-2"
              data-testid="sensors-testbench-payload-preview-empty"
            >
              No test payload sent yet.{" "}
              {validationUi.emptyStateMessage ??
                "Mint a token and run “Send test payload” to preview the exact JSON Verdant submits."}
            </p>
          )}
        </details>

        {history.length > 0 && (
          <div
            className="mt-3 border-t border-border/40 pt-2"
            data-testid="sensors-testbench-history"
          >
            <div className="flex flex-wrap items-center justify-between mb-1 gap-2">
              <div className="text-xs font-medium flex items-center gap-1">
                <History className="size-3" />
                Local test history — clears on refresh
              </div>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={copyHistoryJson}
                  disabled={!canonicalReady}
                  data-testid="sensors-testbench-history-copy-json"
                  title={canonicalDisabledHint ?? undefined}
                >
                  <FileJson className="size-3 mr-1" /> Copy JSON
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={downloadHistoryJson}
                  disabled={!canonicalReady}
                  data-testid="sensors-testbench-history-download-json"
                  title={canonicalDisabledHint ?? undefined}
                >
                  <Download className="size-3 mr-1" /> Download
                </Button>

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={clearHistory}
                  data-testid="sensors-testbench-history-clear"
                >
                  <Trash2 className="size-3 mr-1" /> Clear
                </Button>
              </div>
            </div>
            <ul className="space-y-1">
              {history.map((h) => (
                <li
                  key={h.id}
                  className="rounded border border-border/50 p-2 text-[11px]"
                  data-testid="sensors-testbench-history-item"
                  data-status={h.http_status}
                  data-category={h.classification}
                >
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="font-mono">{h.attempted_at}</span>
                    <span>·</span>
                    <span className="font-medium">HTTP {h.http_status}</span>
                    <span>·</span>
                    <span>{h.classification}</span>
                    {h.inserted !== null && (
                      <span className="text-muted-foreground">· inserted {h.inserted}</span>
                    )}
                    {h.skipped_duplicate !== null && (
                      <span className="text-muted-foreground">· dup {h.skipped_duplicate}</span>
                    )}
                    {h.rejected_count !== null && (
                      <span className="text-muted-foreground">· rejected {h.rejected_count}</span>
                    )}
                  </div>
                  <div className="text-muted-foreground break-all">key: {h.idempotency_key}</div>
                  <details className="mt-1">
                    <summary className="cursor-pointer text-muted-foreground">
                      response body
                    </summary>
                    <pre className="bg-muted/40 rounded p-2 mt-1 overflow-x-auto whitespace-pre-wrap break-words">
                      {redactedResponseBodyJson(h.body)}
                    </pre>
                  </details>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent className="max-w-2xl" data-testid="sensors-testbench-share-modal">
          <DialogHeader>
            <DialogTitle>Share diagnostics</DialogTitle>
            <DialogDescription>
              Support-ready summary. Sensitive values (tokens, authorization headers, secrets,
              server-only keys) are redacted before they leave this panel.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-muted-foreground">bundle filename:</span>
              <code
                className="font-mono break-all"
                data-testid="sensors-testbench-share-bundle-filename"
              >
                {shareModalState.bundleFilename}
              </code>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-muted-foreground">canonical readiness:</span>
              <Badge
                variant="outline"
                className={
                  shareModalState.badgeTone === "ready"
                    ? "text-emerald-700 dark:text-emerald-300 border-emerald-500/40"
                    : shareModalState.badgeTone === "warn"
                      ? "text-amber-700 dark:text-amber-300 border-amber-500/40"
                      : ""
                }
                aria-label={shareModalState.ariaLabel}
                data-testid="sensors-testbench-share-readiness"
                data-status={shareModalState.status}
              >
                {shareModalState.statusLabel}
              </Badge>
            </div>
            <div>
              <div className="text-muted-foreground mb-1">support-ready summary</div>
              <pre
                className="bg-muted/40 rounded p-2 max-h-64 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px]"
                data-testid="sensors-testbench-share-summary"
              >
                {shareModalState.supportSummary}
              </pre>
            </div>
            {shareModalState.redactedInspectorText && (
              <div>
                <div className="text-muted-foreground mb-1">redacted response inspector</div>
                <pre
                  className="bg-muted/40 rounded p-2 max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px]"
                  data-testid="sensors-testbench-share-inspector"
                >
                  {shareModalState.redactedInspectorText}
                </pre>
              </div>
            )}
          </div>

          <DialogFooter className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={copyShareSummary}
              data-testid="sensors-testbench-share-copy-summary"
              aria-label="Copy support-ready diagnostics summary"
            >
              <Copy className="size-3 mr-1" /> Copy summary
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={copyRedactedInspector}
              disabled={!shareModalState.redactedInspectorText}
              data-testid="sensors-testbench-share-copy-inspector"
              aria-label="Copy redacted response inspector"
            >
              <Copy className="size-3 mr-1" /> Copy inspector
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={downloadDiagnosticsBundle}
              disabled={!shareModalState.canDownloadBundle}
              data-testid="sensors-testbench-share-download-bundle"
              aria-label="Download diagnostics bundle"
            >
              <Download className="size-3 mr-1" /> Download bundle
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShareOpen(false)}
              data-testid="sensors-testbench-share-close"
              aria-label="Close share diagnostics modal"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
