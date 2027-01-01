/**
 * EnvironmentCsvImportModal — presenter for the CSV Drop import flow.
 *
 * Owns no business logic: parsing, normalization, coverage, and persistence
 * all live in src/lib/*. This component only renders the current phase and
 * forwards user intent to the view-model and the persistence adapter.
 *
 * Hard constraints:
 *  - No DB writes here. The Confirm CTA calls the supplied `onConfirm` prop.
 *  - Never renders a "Live" badge for CSV. Never derives Live VPD anywhere.
 *  - Cancel never inserts.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useInRouterContext } from "@/lib/react-router-compat";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  INITIAL_IMPORT_STATE,
  applyUnitChoice,
  buildCoveragePreview,
  buildCsvImportDoneMessage,
  buildTimePreview,
  canConfirmImport,
  cancelImport,
  excludeUnresolvedTimeRows,
  hasUnresolvedTime,
  timeBlocksWrite,
  undoTimeExclusion,
  reduceParseResult,
  reopenTimeZoneChoice,
  rowsToPersist,
  startParsingState,
  type ImportState,
} from "@/lib/environmentCsvImportViewModel";
import { readCsvImportTimeZoneChoices } from "@/lib/csvTimestampRules";
import {
  CSV_SOIL_ONLY_MESSAGE,
  parseEnvironmentCSV,
  type ParsedEnvironmentRow,
} from "@/lib/csvParser";
import {
  GGS_CSV_ROOM_MISMATCH_TEST_ID,
  GgsCsvRoomMismatchRules,
} from "@/lib/ggsCsvRoomMismatchRules";
import {
  GGS_CSV_DEVICE_MISMATCH_TEST_ID,
  GgsCsvDeviceMismatchRules,
  type GgsCsvDeviceIdSets,
} from "@/lib/ggsCsvDeviceMismatchRules";
import { GgsCsvPriorDeviceLookup } from "@/lib/ggsCsvPriorDeviceLookup";
import {
  CONTROLLER_SOIL_LABEL,
  CSV_COMPARISON_STATUS_TEST_ID,
  CSV_CONFLICT_WARNING_TEST_ID,
  NO_CSV_SKIPS,
  SOIL_PROBE_SCOPE_CONTROLLER,
  buildCsvConflictWarning,
  csvComparisonNote,
  soilProbeScopeOfRow,
  type CsvImportComparison,
} from "@/lib/csvImportConflictRules";
import {
  ENVIRONMENT_CSV_SATURATED_RUN_TEST_ID,
  EnvironmentCsvSaturatedRunRules,
} from "@/lib/environmentCsvSaturatedRunRules";
import { CSV_PREVIEW_WARNING_COPY } from "@/lib/csvSensorPreviewWarningCopy";
import {
  UNKNOWN_CSV_HISTORY_WINDOW,
  buildCsvHistoryWindowPreview,
  csvHistoryWindowNotice,
  type CsvHistoryWindow,
} from "@/lib/csvHistoryWindowRules";
import {
  CSV_IMPORT_DESCRIPTION,
  CSV_IMPORT_ADD_CURRENT_READING_LABEL,
  CSV_IMPORT_CONFIRM_LABEL,
  CSV_IMPORT_HISTORICAL_CONTEXT_NOTE,
  CSV_IMPORT_READING_COPY,
  CSV_IMPORT_VIEW_HISTORY_LABEL,
  CSV_TIME_FROM_FILE_NOTE,
  CSV_TIME_ZONE_CHANGE_LABEL,
  CSV_TIME_ZONE_CONTINUE_LABEL,
  CSV_TIME_ZONE_HELP,
  CSV_TIME_ZONE_PLACEHOLDER,
  CSV_TIME_ZONE_PROMPT,
  CSV_TIME_ZONE_SELECT_LABEL,
  buildCsvImportFailureMessage,
  buildCsvExcludeUnresolvedLabel,
  buildCsvExcludedRowsNote,
  buildCsvUnresolvedTimeMessage,
  csvTimeZoneNote,
  csvAmbiguousCommaGroupingNote,
  csvSoilMeaningNote,
  csvUnsupportedColumnsNote,
  mergeCsvImportFailureReceipts,
  type CsvImportFailureReceipt,
  type CsvImportFailureReason,
  formatCsvPreviewRow,
} from "@/lib/environmentCsvPreviewCopyRules";
import { CsvPreviewRowQualityLabel } from "@/components/CsvPreviewRowQualityLabel";
import { csvPreviewImportRowQuality } from "@/lib/csvPreviewRowQualityRules";
import {
  CSV_IMPORT_ROW_PREVIEW_NEXT_LABEL,
  CSV_IMPORT_ROW_PREVIEW_PAGE_SIZE,
  CSV_IMPORT_ROW_PREVIEW_PREV_LABEL,
  csvImportRowPreviewRangeLabel,
} from "@/constants/csvImportRowPreviewCopy";

export interface EnvironmentCsvImportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (
    rows: readonly ParsedEnvironmentRow[],
    /** What the preview compared. Passed only when compareWithSavedReadings is supplied. */
    comparison?: CsvImportComparison,
  ) => Promise<{
    insertedCount: number;
    /** Rows skipped as duplicates (same file or already imported). Optional
     *  for callers that predate duplicate-aware import. */
    duplicateCount?: number;
    conflictCount?: number;
    fileConflictCount?: number;
    uncomparedCount?: number;
    contributedSensorRowCount?: number;
    /** Earlier atomic batches committed before a later batch failed. */
    partialWrite?: boolean;
    /** The dispatched batch may have committed without a usable response. */
    unconfirmedWrite?: boolean;
    /** Safe failure classification from persistence, never a raw driver message. */
    failureReason?: CsvImportFailureReason;
    error: string | null;
  }>;
  onUndoImport?: () => Promise<{ error: string | null }>;
  /**
   * Optional post-import handoff destination supplied by the launcher
   * from its own trusted context (assigned plant, else selected tent).
   * Pure navigation — the CTA never runs AI Doctor, never creates
   * alerts or Action Queue items, and is omitted entirely when the
   * launcher has no trustworthy target.
   */
  viewHistoryHref?: string | null;
  /**
   * Optional trusted route to Verdant's existing manual sensor form.
   * Navigation only: it does not save a reading or invoke AI Doctor.
   */
  addCurrentReadingHref?: string | null;
  historyWindow?: CsvHistoryWindow;
  onRetryHistoryWindow?: () => void;
  /**
   * Optional tent lookup for Spider Farmer room ids already stored as CSV
   * provenance. Omitted lookups show no room warning. A failure shows no
   * warning and does not block confirm.
   */
  lookupDifferentGgsRoomIds?: (fileRoomIds: readonly string[]) => Promise<readonly string[]>;
  /**
   * Optional tent lookup for Spider Farmer device serials and sensor ids
   * already stored as CSV provenance. Omitted lookups show no device
   * warning. A failure shows no warning and does not block confirm.
   */
  lookupDifferentGgsDeviceIds?: (fileDeviceIds: GgsCsvDeviceIdSets) => Promise<GgsCsvDeviceIdSets>;
  /**
   * Optional read-only comparison with the tent's saved readings. A Confirm tap
   * waits for it: a conflict is shown and needs a second tap, anything else goes
   * ahead. An incomplete comparison says so and does not block confirm.
   */
  compareWithSavedReadings?: (
    rows: readonly ParsedEnvironmentRow[],
    isCancelled: () => boolean,
  ) => Promise<CsvImportComparison>;
}

const ERROR_COPY: Record<string, string> = {
  wrong_file_type: "That’s not a CSV file.",
  empty_file: "This CSV looks empty or damaged.",
  damaged_file: "This CSV looks empty or damaged.",
  no_sensor_data: "We couldn’t read sensor data from this file.",
  file_too_large: "File is too large to import safely. Try a shorter date range.",
  invalid_time_zone: "That time zone isn’t recognized.",
};

export function EnvironmentCsvImportModal(props: EnvironmentCsvImportModalProps) {
  const {
    open,
    onOpenChange,
    onConfirm,
    onUndoImport,
    viewHistoryHref = null,
    addCurrentReadingHref = null,
    historyWindow = UNKNOWN_CSV_HISTORY_WINDOW,
    onRetryHistoryWindow,
    lookupDifferentGgsRoomIds,
    lookupDifferentGgsDeviceIds,
    compareWithSavedReadings,
  } = props;
  // The handoff CTA is a router Link; render it only when a Router is
  // actually mounted so bare mounts (tests, storybook-style harnesses)
  // degrade to the Close-only footer instead of crashing.
  const inRouter = useInRouterContext();
  const [state, setState] = useState<ImportState>(INITIAL_IMPORT_STATE);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fileRef = useRef<File | null>(null);
  // Bumped on every new parse, file choice and reset; a stale parse never lands.
  const parseGenRef = useRef(0);
  const [zoneChoice, setZoneChoice] = useState("");
  const [undoing, setUndoing] = useState(false);
  const [roomMismatchWarning, setRoomMismatchWarning] = useState<string | null>(null);
  const [deviceMismatchWarning, setDeviceMismatchWarning] = useState<string | null>(null);
  const [deviceLookupPending, setDeviceLookupPending] = useState(false);
  const [deviceLookupNote, setDeviceLookupNote] = useState<string | null>(null);
  const [compared, setCompared] = useState<{
    rows: readonly ParsedEnvironmentRow[];
    comparison: CsvImportComparison;
  } | null>(null);
  const [confirmQueuedFor, setConfirmQueuedFor] = useState<readonly ParsedEnvironmentRow[] | null>(
    null,
  );
  const [rowPreviewPage, setRowPreviewPage] = useState(0);
  const zoneSelectId = useId();
  // The full IANA list is built only while the confirmation picker is visible.
  const zoneChoices = useMemo(
    () => (open && state.phase === "time_confirm" ? readCsvImportTimeZoneChoices() : null),
    [open, state.phase],
  );
  const deviceZone = zoneChoices?.deviceZone ?? null;
  const zones = zoneChoices?.zones ?? [];

  const inFlightRef = useRef(false);
  const failureReceiptRef = useRef<CsvImportFailureReceipt | null>(null);
  const reset = useCallback(() => {
    failureReceiptRef.current = null;
    parseGenRef.current += 1;
    fileRef.current = null;
    setZoneChoice("");
    setState(cancelImport());
  }, []);

  const handleClose = useCallback(() => {
    if (inFlightRef.current) return;
    reset();
    onOpenChange(false);
  }, [reset, onOpenChange]);

  const handleChoose = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFile = useCallback(async (file: File | undefined) => {
    if (!file) return;
    const gen = ++parseGenRef.current;
    fileRef.current = file;
    setZoneChoice("");
    setState(startParsingState());
    const result = await parseEnvironmentCSV(file);
    if (gen !== parseGenRef.current) return;
    setState((prev) => reduceParseResult(prev, result));
  }, []);

  const handleTimeZone = useCallback(async (zone: string) => {
    const file = fileRef.current;
    if (!file || !zone) return;
    const gen = ++parseGenRef.current;
    setState(startParsingState());
    const result = await parseEnvironmentCSV(file, { sourceTimeZone: zone });
    if (gen !== parseGenRef.current || fileRef.current !== file) return;
    setState((prev) => reduceParseResult(prev, result));
  }, []);

  const handleUnit = useCallback((unit: "F" | "C") => {
    setState((prev) => applyUnitChoice(prev, unit));
  }, []);

  const importRows = useMemo(
    () => rowsToPersist(state.parsed, state.timeExclusion),
    [state.parsed, state.timeExclusion],
  );
  // Tied to the exact rows compared, so another file's result is never reused.
  const comparison = compared?.rows === importRows ? compared.comparison : null;
  const comparisonPending =
    !!compareWithSavedReadings &&
    state.phase === "preview" &&
    importRows.length > 0 &&
    comparison === null;
  useEffect(() => {
    if (!compareWithSavedReadings || !comparisonPending) return;
    let cancelled = false;
    void compareWithSavedReadings(importRows, () => cancelled)
      .catch((): CsvImportComparison => ({
        saved: new Map(),
        complete: false,
        counts: NO_CSV_SKIPS,
      }))
      .then((result) => {
        if (!cancelled) setCompared({ rows: importRows, comparison: result });
      });
    return () => {
      cancelled = true;
    };
  }, [compareWithSavedReadings, comparisonPending, importRows]);

  const handleConfirm = useCallback(async () => {
    if (inFlightRef.current || deviceLookupPending) return;
    if (!canConfirmImport(state)) return;
    const rows = importRows;
    if (rows.length === 0) return;
    if (comparisonPending) {
      setConfirmQueuedFor(rows);
      return;
    }
    inFlightRef.current = true;
    setState((prev) => ({ ...prev, phase: "inserting" }));
    try {
      let res: Awaited<ReturnType<EnvironmentCsvImportModalProps["onConfirm"]>>;
      try {
        res = await (comparison ? onConfirm(rows, comparison) : onConfirm(rows));
      } catch {
        res = { insertedCount: 0, error: "Import response unavailable", unconfirmedWrite: true };
      }
      if (res.error) {
        const receipt = mergeCsvImportFailureReceipts(failureReceiptRef.current, res);
        failureReceiptRef.current = receipt;
        setState((prev) => ({
          ...prev,
          phase: "error",
          errorCode: "insert_failed",
          errorMessage: buildCsvImportFailureMessage(
            receipt.insertedCount,
            receipt.partialWrite === true,
            receipt.unconfirmedWrite === true,
            res.failureReason,
          ),
          insertedCount: receipt.insertedCount,
          duplicateCount: res.duplicateCount ?? 0,
          contributedSensorRowCount: res.contributedSensorRowCount ?? null,
          partialWrite: receipt.partialWrite === true,
        }));
        return;
      }
      // A successful full retry has resolved this file through inserts or dedupe.
      failureReceiptRef.current = null;
      setState((prev) => ({
        ...prev,
        phase: "done",
        errorCode: null,
        errorMessage: null,
        insertedCount: res.insertedCount,
        duplicateCount: res.duplicateCount ?? 0,
        conflictCount: res.conflictCount ?? 0,
        fileConflictCount: res.fileConflictCount ?? 0,
        uncomparedCount: res.uncomparedCount ?? 0,
        contributedSensorRowCount: res.contributedSensorRowCount ?? null,
      }));
    } finally {
      inFlightRef.current = false;
    }
  }, [state, importRows, comparison, comparisonPending, onConfirm, deviceLookupPending]);

  const confirmQueued = confirmQueuedFor === importRows && state.phase === "preview";
  useEffect(() => {
    if (!confirmQueued || !comparison || deviceLookupPending) return;
    setConfirmQueuedFor(null);
    // A conflict the grower hasn't seen yet needs its own tap.
    if (comparison.counts.conflictCount === 0) void handleConfirm();
  }, [confirmQueued, comparison, deviceLookupPending, handleConfirm]);

  const handleUndo = useCallback(async () => {
    if (!onUndoImport || undoing) return;
    setUndoing(true);
    try {
      const result = await onUndoImport();
      if (result.error) {
        setState((prev) => ({
          ...prev,
          phase: "error",
          errorCode: "insert_failed",
          errorMessage: result.error,
          partialWrite: false,
        }));
        return;
      }
      handleClose();
    } finally {
      setUndoing(false);
    }
  }, [handleClose, onUndoImport, undoing]);

  const fileRoomIds = useMemo(
    () => GgsCsvRoomMismatchRules.fileRoomIds(state.parsed?.validRows ?? []),
    [state.parsed],
  );
  const fileRoomKey = fileRoomIds.join("\u0000");
  useEffect(() => {
    if (!lookupDifferentGgsRoomIds || fileRoomIds.length === 0 || state.phase !== "preview") {
      setRoomMismatchWarning(null);
      return;
    }
    let cancelled = false;
    void lookupDifferentGgsRoomIds(fileRoomIds)
      .then((stored) => {
        if (cancelled) return;
        setRoomMismatchWarning(GgsCsvRoomMismatchRules.warning(fileRoomIds, stored));
      })
      .catch(() => {
        if (!cancelled) setRoomMismatchWarning(null);
      });
    return () => {
      cancelled = true;
    };
  }, [fileRoomKey, fileRoomIds, lookupDifferentGgsRoomIds, state.phase]);

  const fileDeviceIds = useMemo(
    () => GgsCsvDeviceMismatchRules.fileDeviceIds(state.parsed?.validRows ?? []),
    [state.parsed],
  );
  const fileDeviceKey = `${fileDeviceIds.serials.join("\u0000")}\u0001${fileDeviceIds.sensors.join("\u0000")}`;
  useEffect(() => {
    const hasDevice = fileDeviceIds.serials.length > 0 || fileDeviceIds.sensors.length > 0;
    if (!lookupDifferentGgsDeviceIds || !hasDevice || state.phase !== "preview") {
      setDeviceMismatchWarning(null);
      setDeviceLookupPending(false);
      setDeviceLookupNote(null);
      return;
    }
    let cancelled = false;
    setDeviceLookupPending(true);
    setDeviceLookupNote(GgsCsvPriorDeviceLookup.pendingNote);
    const timer = setTimeout(() => {
      if (cancelled) return;
      cancelled = true;
      setDeviceMismatchWarning(null);
      setDeviceLookupNote(GgsCsvPriorDeviceLookup.unknownNote);
      setDeviceLookupPending(false);
    }, GgsCsvPriorDeviceLookup.lookupTimeoutMs);
    void lookupDifferentGgsDeviceIds(fileDeviceIds)
      .then((stored) => {
        if (cancelled) return;
        if (stored.complete === false) {
          setDeviceMismatchWarning(null);
          setDeviceLookupNote(GgsCsvPriorDeviceLookup.unknownNote);
          return;
        }
        setDeviceLookupNote(null);
        setDeviceMismatchWarning(GgsCsvDeviceMismatchRules.warning(fileDeviceIds, stored));
      })
      .catch(() => {
        if (cancelled) return;
        setDeviceMismatchWarning(null);
        setDeviceLookupNote(GgsCsvPriorDeviceLookup.unknownNote);
      })
      .finally(() => {
        clearTimeout(timer);
        if (!cancelled) setDeviceLookupPending(false);
      });
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [fileDeviceKey, fileDeviceIds, lookupDifferentGgsDeviceIds, state.phase]);

  const coverage = buildCoveragePreview(state.parsed);
  const timePreview = buildTimePreview(state.parsed);
  const timeUnresolved = hasUnresolvedTime(state.parsed);
  const timeBlocked = timeBlocksWrite(state.parsed, state.timeExclusion);
  const canOfferExclusion = timeBlocked && (state.parsed?.validRows.length ?? 0) > 0;
  const unsupportedNote = csvUnsupportedColumnsNote(state.parsed?.unsupportedColumns ?? []);
  const commaGroupingNote = csvAmbiguousCommaGroupingNote(coverage.rowWarnings);
  const parsedRows = state.parsed?.validRows ?? [];
  const soilNote = csvSoilMeaningNote(
    parsedRows.some((r) => r.soil_moisture_pct != null),
    parsedRows.some((r) => r.soil_ec != null),
  );
  const hasControllerSoil = parsedRows.some(
    (r) =>
      (r.soil_temp_c != null || r.soil_moisture_pct != null || r.soil_ec != null) &&
      soilProbeScopeOfRow(r.raw_payload) === SOIL_PROBE_SCOPE_CONTROLLER,
  );
  // One message: a conflict warning takes over from the separate room and device ones.
  const conflictWarning = comparison
    ? buildCsvConflictWarning(
        comparison.counts,
        roomMismatchWarning !== null || deviceMismatchWarning !== null,
      )
    : null;
  const comparisonNote = comparison || comparisonPending ? csvComparisonNote(comparison) : null;
  const saturatedRunWarnings = useMemo(
    () => EnvironmentCsvSaturatedRunRules.warnings(state.parsed?.validRows ?? []),
    [state.parsed],
  );
  const saturatedSuspectRowNumbers = useMemo(
    () => EnvironmentCsvSaturatedRunRules.suspectRowNumbers(state.parsed?.validRows ?? []),
    [state.parsed],
  );
  const previewRows = state.parsed?.validRows ?? [];
  const rowPreviewPageCount = Math.max(
    1,
    Math.ceil(previewRows.length / CSV_IMPORT_ROW_PREVIEW_PAGE_SIZE),
  );
  const rowPreviewPageIndex = Math.min(rowPreviewPage, rowPreviewPageCount - 1);
  const rowPreviewStart = rowPreviewPageIndex * CSV_IMPORT_ROW_PREVIEW_PAGE_SIZE;
  const rowPreviewSlice = previewRows.slice(
    rowPreviewStart,
    rowPreviewStart + CSV_IMPORT_ROW_PREVIEW_PAGE_SIZE,
  );
  const rowPreviewPrevRef = useRef<HTMLButtonElement>(null);
  const rowPreviewNextRef = useRef<HTMLButtonElement>(null);
  const rowPreviewFocusTarget = useRef<"prev" | "next" | null>(null);
  const rowPreviewParsedRef = useRef(state.parsed);
  if (rowPreviewParsedRef.current !== state.parsed) {
    rowPreviewParsedRef.current = state.parsed;
    if (rowPreviewPage !== 0) setRowPreviewPage(0);
  }
  useEffect(() => {
    const target = rowPreviewFocusTarget.current;
    if (target === "prev") rowPreviewPrevRef.current?.focus();
    if (target === "next") rowPreviewNextRef.current?.focus();
    rowPreviewFocusTarget.current = null;
  }, [rowPreviewPageIndex]);
  const windowPreview = buildCsvHistoryWindowPreview(
    state.parsed?.validRows ?? [],
    historyWindow,
    new Date(),
  );

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : handleClose())}>
      <DialogContent data-testid="csv-import-modal" className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import historical data</DialogTitle>
          <DialogDescription>{CSV_IMPORT_DESCRIPTION}</DialogDescription>
        </DialogHeader>

        <div
          className="space-y-1 text-xs text-muted-foreground"
          data-testid="csv-import-history-window"
          role="status"
        >
          <p>{csvHistoryWindowNotice(historyWindow)}</p>
          {onRetryHistoryWindow &&
          (historyWindow.status === "error" || historyWindow.status === "unknown") ? (
            <Button type="button" size="sm" variant="outline" onClick={onRetryHistoryWindow}>
              Retry history access
            </Button>
          ) : null}
        </div>

        {state.phase === "idle" ? (
          <div data-testid="csv-import-entry" className="space-y-3">
            <p className="text-xs text-muted-foreground">Data is read-only and source-tagged.</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              data-testid="csv-import-file-input"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <Button onClick={handleChoose} data-testid="csv-import-choose">
              Choose CSV
            </Button>
          </div>
        ) : null}

        {state.phase === "parsing" ? (
          <p data-testid="csv-import-parsing" className="text-sm">
            {CSV_IMPORT_READING_COPY}
          </p>
        ) : null}

        {state.phase === "time_confirm" ? (
          <form
            data-testid="csv-import-time-confirm"
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void handleTimeZone(zoneChoice);
            }}
          >
            <p className="text-sm font-medium">{CSV_TIME_ZONE_PROMPT}</p>
            <p className="text-xs text-muted-foreground">{CSV_TIME_ZONE_HELP}</p>
            {state.parsed?.unresolvedTimeRows?.[0] ? (
              <p className="text-xs" data-testid="csv-import-time-example">
                Example from row {state.parsed.unresolvedTimeRows[0].rowNumber}:{" "}
                <span className="font-mono">{state.parsed.unresolvedTimeRows[0].sourceText}</span>
              </p>
            ) : null}
            <label htmlFor={zoneSelectId} className="block text-xs font-medium">
              {CSV_TIME_ZONE_SELECT_LABEL}
            </label>
            <select
              id={zoneSelectId}
              data-testid="csv-import-time-zone-select"
              className="w-full rounded-md border bg-background px-2 py-2 text-sm"
              value={zoneChoice}
              onChange={(e) => setZoneChoice(e.target.value)}
            >
              <option value="">{CSV_TIME_ZONE_PLACEHOLDER}</option>
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z === deviceZone ? `${z} (this device)` : z}
                </option>
              ))}
            </select>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={handleClose}
                data-testid="csv-import-time-cancel"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!zoneChoice} data-testid="csv-import-time-continue">
                {CSV_TIME_ZONE_CONTINUE_LABEL}
              </Button>
            </DialogFooter>
          </form>
        ) : null}

        {state.phase === "unit_confirm" ? (
          <div data-testid="csv-import-unit-confirm" className="space-y-3">
            <p className="text-sm font-medium">Quick check on temperature units.</p>
            <div className="flex gap-2">
              <Button onClick={() => handleUnit("F")} data-testid="csv-import-unit-f">
                This is °F
              </Button>
              <Button
                variant="secondary"
                onClick={() => handleUnit("C")}
                data-testid="csv-import-unit-c"
              >
                This is °C
              </Button>
            </div>
          </div>
        ) : null}

        {state.phase === "preview" ? (
          <div data-testid="csv-import-preview" className="space-y-3">
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <dt className="text-muted-foreground">Sensor rows</dt>
                <dd data-testid="csv-import-valid-count">{coverage.validRows}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Days of coverage</dt>
                <dd data-testid="csv-import-days">{coverage.daysCovered}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Rows skipped</dt>
                <dd data-testid="csv-import-skipped-count">{coverage.skippedRows}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Date range</dt>
                <dd data-testid="csv-import-date-range">
                  {coverage.dateRange
                    ? `${new Date(coverage.dateRange.start).toLocaleDateString()} → ${new Date(coverage.dateRange.end).toLocaleDateString()}`
                    : "—"}
                </dd>
              </div>
            </dl>
            {windowPreview && windowPreview.outsideCount > 0 ? (
              <p data-testid="csv-import-outside-window" className="text-sm" role="note">
                {windowPreview.outsideCount} of {windowPreview.observationCount} observations fall
                outside this history window. Import keeps their original timestamps; they can be
                saved without appearing in the current history view.
              </p>
            ) : null}
            {coverage.partialSuccess && coverage.partialMessage ? (
              <div
                data-testid="csv-import-partial-banner"
                className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200"
              >
                {coverage.partialMessage}
              </div>
            ) : null}
            {commaGroupingNote ? (
              <p data-testid="csv-import-comma-grouping" className="text-xs" role="note">
                {commaGroupingNote}
              </p>
            ) : null}
            {soilNote ? (
              <p data-testid="csv-import-soil-meaning" className="text-xs" role="note">
                {soilNote}
              </p>
            ) : null}
            {hasControllerSoil ? (
              <p data-testid="csv-import-soil-scope" className="text-xs" role="note">
                {CONTROLLER_SOIL_LABEL}
              </p>
            ) : null}
            {unsupportedNote ? (
              <p data-testid="csv-import-unsupported-columns" className="text-xs" role="note">
                {unsupportedNote}
              </p>
            ) : null}
            <div data-testid="csv-import-time-preview" className="space-y-1 text-xs">
              <p>
                {timePreview.sourceTimeZone
                  ? csvTimeZoneNote(timePreview.sourceTimeZone)
                  : CSV_TIME_FROM_FILE_NOTE}
              </p>
              {timePreview.samples.length > 0 ? (
                <ul className="space-y-0.5 font-mono" data-testid="csv-import-time-samples">
                  {timePreview.samples.map((t) => (
                    <li key={t.rowNumber}>
                      Row {t.rowNumber}: {t.sourceText} ({t.zoneLabel}, UTC{t.utcOffset}) →{" "}
                      {t.observedAt}
                    </li>
                  ))}
                </ul>
              ) : null}
              {timePreview.sourceTimeZone ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setState((prev) => reopenTimeZoneChoice(prev))}
                  data-testid="csv-import-time-change"
                >
                  {CSV_TIME_ZONE_CHANGE_LABEL}
                </Button>
              ) : null}
            </div>
            {timeBlocked ? (
              <div
                role="alert"
                data-testid="csv-import-time-blocked"
                className="space-y-1 rounded-md border border-destructive/50 px-3 py-2 text-xs"
              >
                <p>
                  {buildCsvUnresolvedTimeMessage(
                    timePreview.sourceTimeZone,
                    timePreview.ambiguousCount,
                    timePreview.nonexistentCount,
                  )}
                </p>
                <ul className="font-mono">
                  {timePreview.unresolvedExamples.map((u) => (
                    <li key={u.rowNumber}>
                      Row {u.rowNumber}: {u.sourceText}
                    </li>
                  ))}
                  {timePreview.unresolvedCount > timePreview.unresolvedExamples.length ? (
                    <li>
                      …and {timePreview.unresolvedCount - timePreview.unresolvedExamples.length}{" "}
                      more
                    </li>
                  ) : null}
                </ul>
                {canOfferExclusion ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setState((prev) => excludeUnresolvedTimeRows(prev))}
                    data-testid="csv-import-time-exclude"
                  >
                    {buildCsvExcludeUnresolvedLabel(
                      timePreview.unresolvedCount,
                      state.parsed?.validRows.length ?? 0,
                    )}
                  </Button>
                ) : null}
              </div>
            ) : null}
            {timeUnresolved && !timeBlocked && state.timeExclusion ? (
              <div
                role="status"
                data-testid="csv-import-time-excluded"
                className="space-y-1 rounded-md border px-3 py-2 text-xs"
              >
                <p>
                  {buildCsvExcludedRowsNote(
                    state.timeExclusion.rowNumbers,
                    state.parsed?.validRows.length ?? 0,
                  )}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setState((prev) => undoTimeExclusion(prev))}
                  data-testid="csv-import-time-exclude-undo"
                >
                  Undo
                </Button>
              </div>
            ) : null}
            {conflictWarning ? (
              <div
                role="status"
                data-testid={CSV_CONFLICT_WARNING_TEST_ID}
                className="space-y-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-100"
              >
                {conflictWarning.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
            ) : null}
            {roomMismatchWarning && !conflictWarning ? (
              <p
                role="status"
                data-testid={GGS_CSV_ROOM_MISMATCH_TEST_ID}
                className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-100"
              >
                {roomMismatchWarning}
              </p>
            ) : null}
            {comparisonNote ? (
              <p
                role="status"
                data-testid={CSV_COMPARISON_STATUS_TEST_ID}
                className="text-sm text-muted-foreground"
              >
                {comparisonNote}
              </p>
            ) : null}
            {/* One progress line at a time. Once compared, an unfinished device check still shows. */}
            {deviceLookupNote && !comparisonPending ? (
              <p
                role="status"
                data-testid={GgsCsvPriorDeviceLookup.lookupStatusTestId}
                className="text-sm text-muted-foreground"
              >
                {deviceLookupNote}
              </p>
            ) : null}
            {deviceMismatchWarning && !conflictWarning ? (
              <p
                role="status"
                data-testid={GGS_CSV_DEVICE_MISMATCH_TEST_ID}
                className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-100"
              >
                {deviceMismatchWarning}
              </p>
            ) : null}
            {saturatedRunWarnings.length > 0 ? (
              <div
                role="status"
                data-testid={ENVIRONMENT_CSV_SATURATED_RUN_TEST_ID}
                className="space-y-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-100"
              >
                <ul className="space-y-0.5">
                  {saturatedRunWarnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
                <p className="text-xs">
                  {CSV_PREVIEW_WARNING_COPY.saturated_reading_run.whyItMatters}
                </p>
              </div>
            ) : null}
            <ul
              data-testid="csv-import-row-preview"
              className="max-h-64 space-y-1 overflow-auto text-xs text-muted-foreground"
            >
              {rowPreviewSlice.map((r) => (
                <li key={r.rowNumber} className="flex flex-wrap items-center gap-2">
                  <span>{formatCsvPreviewRow(r)}</span>
                  <CsvPreviewRowQualityLabel
                    quality={csvPreviewImportRowQuality(saturatedSuspectRowNumbers, r.rowNumber)}
                    testId={`csv-import-row-quality-${r.rowNumber}`}
                  />
                </li>
              ))}
            </ul>
            {previewRows.length > CSV_IMPORT_ROW_PREVIEW_PAGE_SIZE ? (
              <div
                className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
                data-testid="csv-import-row-preview-pager"
              >
                <Button
                  ref={rowPreviewPrevRef}
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid="csv-import-row-preview-prev"
                  disabled={rowPreviewPageIndex === 0}
                  onClick={() => {
                    const previousPage = Math.max(0, rowPreviewPageIndex - 1);
                    if (previousPage === 0) rowPreviewFocusTarget.current = "next";
                    setRowPreviewPage(previousPage);
                  }}
                >
                  {CSV_IMPORT_ROW_PREVIEW_PREV_LABEL}
                </Button>
                <span data-testid="csv-import-row-preview-range" aria-live="polite">
                  {csvImportRowPreviewRangeLabel(
                    previewRows.length === 0 ? 0 : rowPreviewStart + 1,
                    rowPreviewStart + rowPreviewSlice.length,
                    previewRows.length,
                  )}
                </span>
                <Button
                  ref={rowPreviewNextRef}
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid="csv-import-row-preview-next"
                  disabled={rowPreviewPageIndex >= rowPreviewPageCount - 1}
                  onClick={() => {
                    const nextPage = Math.min(rowPreviewPageCount - 1, rowPreviewPageIndex + 1);
                    if (nextPage >= rowPreviewPageCount - 1) rowPreviewFocusTarget.current = "prev";
                    setRowPreviewPage(nextPage);
                  }}
                >
                  {CSV_IMPORT_ROW_PREVIEW_NEXT_LABEL}
                </Button>
              </div>
            ) : null}
            <DialogFooter>
              <Button variant="ghost" onClick={handleClose} data-testid="csv-import-cancel">
                Cancel
              </Button>
              <Button
                onClick={handleConfirm}
                disabled={!canConfirmImport(state) || deviceLookupPending || confirmQueued}
                data-testid="csv-import-confirm"
              >
                {CSV_IMPORT_CONFIRM_LABEL}
              </Button>
            </DialogFooter>
          </div>
        ) : null}

        {state.phase === "inserting" ? (
          <p data-testid="csv-import-inserting" className="text-sm">
            Saving CSV context…
          </p>
        ) : null}

        {state.phase === "done" ? (
          <div data-testid="csv-import-done" className="space-y-2">
            <p className="text-sm">
              {buildCsvImportDoneMessage(
                state.insertedCount,
                state.duplicateCount,
                state.contributedSensorRowCount ?? undefined,
                state.timeExclusion?.rowNumbers.length ?? 0,
                state,
              )}
            </p>
            <p className="text-xs text-muted-foreground" data-testid="csv-import-historical-note">
              {CSV_IMPORT_HISTORICAL_CONTEXT_NOTE}
            </p>
            <DialogFooter>
              {state.insertedCount > 0 && onUndoImport ? (
                <Button
                  variant="outline"
                  onClick={handleUndo}
                  disabled={undoing}
                  data-testid="csv-import-undo-batch"
                >
                  {undoing ? "Undoing…" : "Undo this import"}
                </Button>
              ) : null}
              {addCurrentReadingHref && inRouter ? (
                <Button asChild data-testid="csv-import-add-current-reading">
                  <Link to={addCurrentReadingHref} onClick={handleClose}>
                    {CSV_IMPORT_ADD_CURRENT_READING_LABEL}
                  </Link>
                </Button>
              ) : null}
              {viewHistoryHref && inRouter ? (
                <Button asChild variant="secondary" data-testid="csv-import-view-history">
                  <Link to={viewHistoryHref} onClick={handleClose}>
                    {CSV_IMPORT_VIEW_HISTORY_LABEL}
                  </Link>
                </Button>
              ) : null}
              <Button onClick={handleClose}>Close</Button>
            </DialogFooter>
          </div>
        ) : null}

        {state.phase === "error" ? (
          <div data-testid="csv-import-error" className="space-y-2">
            <p className="text-sm text-destructive">
              {/* The parser's soil-only reason is more useful than the generic copy. */}
              {(state.errorCode === "no_sensor_data" && state.errorMessage === CSV_SOIL_ONLY_MESSAGE
                ? CSV_SOIL_ONLY_MESSAGE
                : null) ||
                (state.errorCode && ERROR_COPY[state.errorCode]) ||
                (state.errorCode === "insert_failed"
                  ? (state.errorMessage ??
                    buildCsvImportFailureMessage(state.insertedCount, state.partialWrite))
                  : state.errorMessage) ||
                "Something went wrong."}
            </p>
            {commaGroupingNote ? (
              <p data-testid="csv-import-comma-grouping" className="text-xs" role="note">
                {commaGroupingNote}
              </p>
            ) : null}
            <DialogFooter>
              {state.errorCode === "insert_failed" ? (
                <>
                  {viewHistoryHref && inRouter ? (
                    <Button asChild variant="secondary">
                      <Link to={viewHistoryHref} onClick={handleClose}>
                        {CSV_IMPORT_VIEW_HISTORY_LABEL}
                      </Link>
                    </Button>
                  ) : null}
                  <Button onClick={handleConfirm} data-testid="csv-import-retry">
                    Retry import
                  </Button>
                </>
              ) : null}
              <Button variant="ghost" onClick={handleClose}>
                Close
              </Button>
            </DialogFooter>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
