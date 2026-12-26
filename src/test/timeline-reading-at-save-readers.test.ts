import { describe, expect, it } from "vitest";
import {
  buildSensorSnapshot,
  buildSensorSnapshotSavePayload,
  type RawSensorRow,
} from "@/lib/latestSensorSnapshotRules";
import { persistedSensorSourceLabel } from "@/lib/quickLogSnapshotStripAdapter";
import { buildTimelineEvidenceDetailViewModel } from "@/lib/timelineEvidenceDetailViewModel";
import { TimelineQuickLogEnvironmentSnapshotReadback } from "@/lib/timelineQuickLogEnvironmentSnapshotReadback";
import {
  READING_AT_SAVE_LABEL,
  READING_AT_SAVE_NO_VALUES_MESSAGE,
  describeReadingAtSave,
  formatReadingAtSaveCaption,
  resolvePersistedReadingAtSave,
} from "@/lib/timelineReadingAtSaveRules";

/**
 * Seat A P2 on #3234: the Timeline card showed a saved reading as
 * "Reading at save", but the evidence drawer and the diary summary export
 * still called the same note "Source: invalid" with no values. These pin the
 * drawer and the export to the card's projection and label.
 */

const NOW = new Date("2026-12-09T12:00:00.000Z");
const CAPTURED = "2026-12-09T11:48:00.000Z";
const NOTE_AT = "2026-12-09T12:00:00.000Z";

function row(overrides: Partial<RawSensorRow>): RawSensorRow {
  return {
    id: "row",
    tent_id: "tent-1",
    metric: "temperature_c",
    value: 25,
    source: "live",
    quality: "ok",
    captured_at: CAPTURED,
    ts: CAPTURED,
    created_at: CAPTURED,
    raw_payload: null,
    ...overrides,
  };
}

/** The exact envelope both Quick Log save paths persist under `details.sensor`. */
function savedEnvelope(source = "live"): Record<string, unknown> {
  const snapshot = buildSensorSnapshot(
    [
      row({ id: "t", metric: "temperature_c", value: 25, source }),
      row({ id: "h", metric: "humidity_pct", value: 61, source }),
      row({ id: "v", metric: "vpd_kpa", value: 1.18, source }),
    ],
    { tentId: "tent-1", now: NOW },
  );
  const envelope = buildSensorSnapshotSavePayload({
    ...snapshot,
    source: persistedSensorSourceLabel(snapshot.source) as typeof snapshot.source,
  });
  if (!envelope) throw new Error("fixture envelope did not build");
  return envelope as unknown as Record<string, unknown>;
}

function drawerFor(sensor: Record<string, unknown>) {
  const vm = buildTimelineEvidenceDetailViewModel(
    {
      id: "entry-1",
      note: "Leaves praying after lights on.",
      entry_at: NOTE_AT,
      details: { event_type: "observation", sensor },
    },
    { nowMs: NOW.getTime() },
  );
  if (!vm?.sensor) throw new Error("drawer built no sensor summary");
  return vm;
}

describe("resolvePersistedReadingAtSave", () => {
  it("labels an envelope whose stored source is live", () => {
    expect(resolvePersistedReadingAtSave(savedEnvelope("live"))?.label).toBe(READING_AT_SAVE_LABEL);
  });

  it("leaves manual and CSV envelopes to their own badge", () => {
    expect(resolvePersistedReadingAtSave(savedEnvelope("manual"))).toBeNull();
    expect(resolvePersistedReadingAtSave({ ...savedEnvelope("live"), source: "csv" })).toBeNull();
  });

  it("keeps the live fence on flat legacy claims and live aliases", () => {
    expect(
      resolvePersistedReadingAtSave({ source: "live", ts: CAPTURED, temp_f: 74, rh: 58 }),
    ).toBeNull();
    for (const alias of ["sensor", "supabase", "pi_bridge"]) {
      expect(resolvePersistedReadingAtSave({ ...savedEnvelope("live"), source: alias })).toBeNull();
    }
  });
});

describe("describeReadingAtSave", () => {
  const envelope = savedEnvelope("live");

  it("says how long before the note the reading was taken", () => {
    expect(describeReadingAtSave({ sensor: envelope, noteAt: NOTE_AT })).toEqual({
      takenText: "Taken 12 min before this note",
      staleAtSave: false,
      hasValues: true,
    });
  });

  it("says a reading within a minute of the note was taken with it", () => {
    const caption = describeReadingAtSave({ sensor: envelope, noteAt: "2026-12-09T11:48:40.000Z" });
    expect(caption?.takenText).toBe("Taken with this note");
  });

  it("does not depend on the device time zone", () => {
    const original = process.env.TZ;
    try {
      process.env.TZ = "America/Chicago";
      const chicago = describeReadingAtSave({ sensor: envelope, noteAt: NOTE_AT });
      process.env.TZ = "UTC";
      expect(describeReadingAtSave({ sensor: envelope, noteAt: NOTE_AT })).toEqual(chicago);
    } finally {
      process.env.TZ = original;
    }
  });

  it("flags a reading the save path marked stale", () => {
    const stale = { ...envelope, freshness: "stale" };
    const caption = describeReadingAtSave({ sensor: stale, noteAt: NOTE_AT });
    expect(caption?.staleAtSave).toBe(true);
    expect(formatReadingAtSaveCaption(caption)).toBe(
      "Taken 12 min before this note · stale when saved",
    );
  });

  it("says when no values were saved", () => {
    const empty = {
      ...envelope,
      metrics: {
        temp_f: null,
        humidity_pct: null,
        vpd_kpa: null,
        soil_moisture_pct: null,
        co2_ppm: null,
      },
    };
    const caption = describeReadingAtSave({ sensor: empty, noteAt: NOTE_AT });
    expect(caption?.hasValues).toBe(false);
    expect(formatReadingAtSaveCaption(caption)).toContain(READING_AT_SAVE_NO_VALUES_MESSAGE);
  });

  it("returns null for anything that is not a save envelope", () => {
    expect(
      describeReadingAtSave({ sensor: { source: "live", rh: 58 }, noteAt: NOTE_AT }),
    ).toBeNull();
    expect(describeReadingAtSave({ sensor: null, noteAt: NOTE_AT })).toBeNull();
  });
});

describe("evidence drawer: a reading saved with the note", () => {
  it("shows the saved values instead of 'No usable sensor readings'", () => {
    const vm = drawerFor(savedEnvelope("live"));
    expect(vm.sensor?.rhPercent).toBe(61);
    expect(vm.sensor?.vpdKpa).toBe(1.18);
    expect(vm.sensor?.tempC).toBe(25);
    expect(vm.sensor?.warnings).not.toContain("No usable sensor readings.");
  });

  it("labels it Reading at save, never Live or Invalid", () => {
    const vm = drawerFor(savedEnvelope("live"));
    expect(vm.sensor?.readingAtSave?.label).toBe(READING_AT_SAVE_LABEL);
    expect(vm.sourceLabels).toContain(READING_AT_SAVE_LABEL);
    expect(vm.sourceLabels).not.toContain("Invalid");
    expect(vm.sourceLabels).not.toContain("Live");
    expect(vm.sensor?.warnings).not.toContain("Snapshot source is invalid or unverified.");
    expect(vm.sensor?.readingAtSaveCaption).toBe("Taken 12 min before this note");
  });

  it("keeps the fence: the summary source stays invalid and never supports current context", () => {
    const vm = drawerFor(savedEnvelope("live"));
    expect(vm.sensor?.source).toBe("invalid");
    expect(vm.sensor?.canSupportCurrentContext).toBe(false);
  });

  it("still calls a flat legacy live claim invalid", () => {
    const vm = drawerFor({ source: "live", ts: CAPTURED, temp_c: 23, rh: 58 });
    expect(vm.sensor?.readingAtSave).toBeNull();
    expect(vm.sourceLabels).toContain("Invalid");
    expect(vm.sensor?.warnings).toContain("Snapshot source is invalid or unverified.");
  });

  it("shows a manual envelope's values under its own Manual label", () => {
    const vm = drawerFor(savedEnvelope("manual"));
    expect(vm.sensor?.rhPercent).toBe(61);
    expect(vm.sensor?.readingAtSave).toBeNull();
    expect(vm.sourceLabels).toContain("Manual");
  });
});

describe("diary summary export: a reading saved with the note", () => {
  it("prints the saved values labelled Reading at save", () => {
    const line = TimelineQuickLogEnvironmentSnapshotReadback.pdfReadingLine({
      event_type: "observation",
      sensor: savedEnvelope("live"),
    });
    expect(line).not.toBeNull();
    expect(line?.startsWith(`${READING_AT_SAVE_LABEL}: `)).toBe(true);
    expect(line).toContain("61");
    expect(line).toContain("1.18");
  });

  it("prints a manual envelope's values with no Reading at save label", () => {
    const line = TimelineQuickLogEnvironmentSnapshotReadback.pdfReadingLine({
      event_type: "observation",
      sensor: savedEnvelope("manual"),
    });
    expect(line).toContain("61");
    expect(line?.startsWith(READING_AT_SAVE_LABEL)).toBe(false);
  });
});
