/**
 * quickLogMemoryPhotoRules — the pure half of the QuickLog memory photo
 * thumbnail. The photo saved with a Water or Note sits on the diary row that
 * names the action's id; these rules attach that stored reference to the
 * action and decide what the card shows for it.
 */
import { describe, expect, it } from "vitest";

import { AI_DOCTOR_PHASE1_TIMELINE_KIND } from "@/lib/aiDoctorPhase1TimelineDraft";
import type { ParsedPhenoEvidenceReceipt } from "@/lib/phenoEvidenceCaptureRules";
import {
  QUICK_LOG_MEMORY_PHOTO_FALLBACK_ALT,
  attachQuickLogMemoryPhotos,
  buildQuickLogMemoryPhotoAlt,
  buildQuickLogMemoryPhotoSigningRows,
  listQuickLogMemoryPhotoDiaryEntryIds,
  mapQuickLogMemoryPhotoDisplayUrls,
  quickLogMemoryEntryShowsActionPhoto,
  quickLogMemoryPhotoLoadKey,
  resolveQuickLogMemoryPhotoView,
  type QuickLogMemoryPhotoDiaryRow,
} from "@/lib/quickLogMemoryPhotoRules";
import type {
  QuickLogActionEvent,
  QuickLogTimelineEntry,
} from "@/lib/quickLogTimelineGroupingViewModel";

const TENT = "tent-1";
const OWNER = "owner-1";

function action(id: string, overrides: Partial<QuickLogActionEvent> = {}): QuickLogActionEvent {
  return {
    id,
    kind: "note",
    source: "manual",
    plantId: null,
    tentId: TENT,
    occurredAt: "2026-12-04T15:00:00.000Z",
    noteText: "Canopy check",
    ...overrides,
  };
}

function actionEntry(a: QuickLogActionEvent): QuickLogTimelineEntry {
  return { kind: "action", occurredAt: a.occurredAt, action: a, actionSourceLabel: "Manual" };
}

function diaryRow(
  id: string,
  actionId: string | null,
  overrides: Partial<QuickLogMemoryPhotoDiaryRow> = {},
): QuickLogMemoryPhotoDiaryRow {
  return {
    id,
    entry_at: "2026-12-04T15:00:00.000Z",
    plant_id: null,
    tent_id: TENT,
    photo_url: null,
    details: {
      ...(actionId ? { linked_grow_event_id: actionId } : {}),
      photo_url: `${OWNER}/grow-1/${id}.jpg`,
    },
    ...overrides,
  };
}

describe("attachQuickLogMemoryPhotos", () => {
  it("attaches the stored reference of the diary row that names the action", () => {
    const original = action("n1");
    const entries = [actionEntry(original)];
    const out = attachQuickLogMemoryPhotos(entries, [diaryRow("d1", "n1")]);
    expect(out).toHaveLength(1);
    const first = out[0];
    expect(first.kind).toBe("action");
    if (first.kind !== "action") throw new Error("expected an action entry");
    expect(first.action.photo).toEqual({
      diaryEntryId: "d1",
      entryAt: "2026-12-04T15:00:00.000Z",
      photoUrl: null,
      detailsPhotoUrl: `${OWNER}/grow-1/d1.jpg`,
    });
    // Nothing else about the action changes.
    expect({ ...first.action, photo: undefined }).toEqual({
      ...original,
      photo: undefined,
    });
  });

  it("keeps the top-level photo_url when the row has one", () => {
    const out = attachQuickLogMemoryPhotos(
      [actionEntry(action("n1"))],
      [
        diaryRow("d1", "n1", {
          photo_url: `${OWNER}/grow-1/top.jpg`,
          details: { linked_grow_event_id: "n1" },
        }),
      ],
    );
    const first = out[0];
    if (first.kind !== "action") throw new Error("expected an action entry");
    expect(first.action.photo).toMatchObject({
      photoUrl: `${OWNER}/grow-1/top.jpg`,
      detailsPhotoUrl: null,
    });
  });

  it("returns the same entry object when no diary row carries a photo for it", () => {
    const entry = actionEntry(action("n1"));
    const noPhoto = diaryRow("d1", "n1", { details: { linked_grow_event_id: "n1" } });
    const blankPhoto = diaryRow("d2", "n1", {
      photo_url: "   ",
      details: { linked_grow_event_id: "n1", photo_url: "" },
    });
    const otherAction = diaryRow("d3", "n2");
    const out = attachQuickLogMemoryPhotos([entry], [noPhoto, blankPhoto, otherAction]);
    expect(out[0]).toBe(entry);
    expect(attachQuickLogMemoryPhotos([entry], [])[0]).toBe(entry);
    expect(attachQuickLogMemoryPhotos([entry], null)[0]).toBe(entry);
  });

  it("never pairs by time: a photo row that names no action attaches to nothing", () => {
    const entry = actionEntry(action("n1"));
    // Same instant, same tent, but no saved action id on the row.
    const out = attachQuickLogMemoryPhotos([entry], [diaryRow("d1", null)]);
    expect(out[0]).toBe(entry);
  });

  it("requires the diary row to sit on the action's own plant and tent", () => {
    const entry = actionEntry(action("n1", { plantId: "plant-1" }));
    const wrongTent = diaryRow("d1", "n1", { plant_id: "plant-1", tent_id: "tent-2" });
    const wrongPlant = diaryRow("d2", "n1", { plant_id: "plant-2" });
    const tentLevel = diaryRow("d3", "n1", { plant_id: null });
    expect(attachQuickLogMemoryPhotos([entry], [wrongTent, wrongPlant, tentLevel])[0]).toBe(entry);

    const match = diaryRow("d4", "n1", { plant_id: "plant-1" });
    const out = attachQuickLogMemoryPhotos([entry], [wrongTent, match]);
    const first = out[0];
    if (first.kind !== "action") throw new Error("expected an action entry");
    expect(first.action.photo?.diaryEntryId).toBe("d4");
  });

  it("picks the newest row, then the lowest id, whatever order rows arrive in", () => {
    const entry = actionEntry(action("n1"));
    const older = diaryRow("d-old", "n1", { entry_at: "2026-12-04T15:00:00.000Z" });
    const newerB = diaryRow("d-b", "n1", { entry_at: "2026-12-04T16:00:00.000Z" });
    const newerA = diaryRow("d-a", "n1", { entry_at: "2026-12-04T16:00:00.000Z" });
    const undated = diaryRow("d-0", "n1", { entry_at: "not a date" });
    const pick = (rows: QuickLogMemoryPhotoDiaryRow[]) => {
      const first = attachQuickLogMemoryPhotos([entry], rows)[0];
      if (first.kind !== "action") throw new Error("expected an action entry");
      return first.action.photo?.diaryEntryId;
    };
    expect(pick([older, newerB, newerA, undated])).toBe("d-a");
    expect(pick([undated, newerA, newerB, older])).toBe("d-a");
    expect(pick([undated, older])).toBe("d-old");
  });

  it("leaves environment entries alone and tolerates malformed rows", () => {
    const environment = {
      kind: "environment",
      occurredAt: "2026-12-04T15:00:00.000Z",
      environment: { id: "n1" },
      environmentCard: {},
      environmentSourceLabel: "Manual",
    } as unknown as QuickLogTimelineEntry;
    const rows = [
      null,
      { id: "", details: { linked_grow_event_id: "n1", photo_url: "x/y/z.jpg" } },
      diaryRow("d1", "n1"),
    ] as unknown as QuickLogMemoryPhotoDiaryRow[];
    const out = attachQuickLogMemoryPhotos([environment], rows);
    expect(out[0]).toBe(environment);
    expect(attachQuickLogMemoryPhotos(null, rows)).toEqual([]);
  });

  it("attaches to a grouped entry as well and does not mutate its input", () => {
    const a = action("w1", { kind: "water", volumeMl: 500, noteText: null });
    const grouped = {
      kind: "grouped",
      occurredAt: a.occurredAt,
      action: a,
      environment: { id: "e1" },
      environmentCard: {},
      actionSourceLabel: "Manual",
      environmentSourceLabel: "Manual",
    } as unknown as QuickLogTimelineEntry;
    const out = attachQuickLogMemoryPhotos([grouped], [diaryRow("d1", "w1")]);
    const first = out[0];
    if (first.kind !== "grouped") throw new Error("expected a grouped entry");
    expect(first.action.photo?.diaryEntryId).toBe("d1");
    expect(a.photo).toBeUndefined();
  });
});

describe("signing rows and visible order", () => {
  const withPhoto = (
    id: string,
    diaryEntryId: string,
    noteText: string | null,
    overrides: Partial<QuickLogActionEvent> = {},
  ) =>
    actionEntry(
      action(id, {
        noteText,
        occurredAt: `2026-12-0${id.slice(-1)}T10:00:00.000Z`,
        photo: {
          diaryEntryId,
          entryAt: null,
          photoUrl: null,
          detailsPhotoUrl: `${OWNER}/grow-1/${diaryEntryId}.jpg`,
        },
        ...overrides,
      }),
    );

  /** What the read hook attaches when a diary row is saved AI Doctor evidence. */
  const evidence = (details: unknown): QuickLogActionEvent["aiDoctorPhase1Evidence"] => ({
    diaryEntryId: "d-evidence",
    entryAt: "2026-12-02T10:00:00.000Z",
    plantId: null,
    tentId: TENT,
    growId: "grow-1",
    details,
  });
  const phenoReceipt: ParsedPhenoEvidenceReceipt = {
    diaryEntryId: "d-pheno",
    entryAt: "2026-12-03T10:00:00.000Z",
    huntId: "hunt-1",
    plantId: "plant-1",
    evidenceGoal: "structure",
    stage: null,
    hasPhoto: true,
    sensorContext: null,
  };

  it("lists one row per photo, in entry order, carrying the action's caption and time", () => {
    const entries = [
      withPhoto("n1", "d1", "First"),
      actionEntry(action("n2")),
      withPhoto("n3", "d3", null),
      withPhoto("n4", "d1", "Repeat of d1"),
    ];
    expect(buildQuickLogMemoryPhotoSigningRows(entries)).toEqual([
      {
        id: "d1",
        photo_url: null,
        details: { photo_url: `${OWNER}/grow-1/d1.jpg` },
        entry_at: "2026-12-01T10:00:00.000Z",
        note: "First",
      },
      {
        id: "d3",
        photo_url: null,
        details: { photo_url: `${OWNER}/grow-1/d3.jpg` },
        entry_at: "2026-12-03T10:00:00.000Z",
        note: "",
      },
    ]);
    expect(listQuickLogMemoryPhotoDiaryEntryIds(entries)).toEqual(["d1", "d3"]);
    expect(buildQuickLogMemoryPhotoSigningRows(null)).toEqual([]);
    expect(buildQuickLogMemoryPhotoSigningRows([actionEntry(action("n2"))])).toEqual([]);
  });

  it("skips a photo whose card is the AI Doctor evidence card or the Pheno receipt card", () => {
    const entries = [
      withPhoto("n1", "d1", "Ordinary note"),
      withPhoto("n2", "d2", "Evidence note", {
        aiDoctorPhase1Evidence: evidence({ kind: AI_DOCTOR_PHASE1_TIMELINE_KIND }),
      }),
      withPhoto("n3", "d3", "Pheno note", { phenoEvidenceReceipt: phenoReceipt }),
      withPhoto("n4", "d4", "Another ordinary note"),
    ];
    // Neither is signed, and neither is a stop in the full image viewer.
    expect(buildQuickLogMemoryPhotoSigningRows(entries).map((row) => row.id)).toEqual(["d1", "d4"]);
    expect(listQuickLogMemoryPhotoDiaryEntryIds(entries)).toEqual(["d1", "d4"]);
  });

  it("keeps the photo when attached evidence would not replace the action card", () => {
    const entries = [
      withPhoto("n1", "d1", "Other kind", {
        aiDoctorPhase1Evidence: evidence({ kind: "something_else" }),
      }),
      withPhoto("n2", "d2", "No details", { aiDoctorPhase1Evidence: evidence(null) }),
      withPhoto("n3", "d3", "Explicit nulls", {
        aiDoctorPhase1Evidence: null,
        phenoEvidenceReceipt: null,
      }),
    ];
    expect(listQuickLogMemoryPhotoDiaryEntryIds(entries)).toEqual(["d1", "d2", "d3"]);
  });
});

describe("quickLogMemoryEntryShowsActionPhoto", () => {
  const plain = action("n1");
  const evidenceDetails = (kind: unknown): QuickLogActionEvent["aiDoctorPhase1Evidence"] => ({
    diaryEntryId: "d-evidence",
    entryAt: "2026-12-04T15:00:00.000Z",
    plantId: null,
    tentId: TENT,
    growId: null,
    details: { kind },
  });
  const receipt: ParsedPhenoEvidenceReceipt = {
    diaryEntryId: "d-pheno",
    entryAt: "2026-12-04T15:00:00.000Z",
    huntId: "hunt-1",
    plantId: "plant-1",
    evidenceGoal: "structure",
    stage: null,
    hasPhoto: false,
    sensorContext: null,
  };
  const groupedWith = (a: QuickLogActionEvent) =>
    ({
      kind: "grouped",
      occurredAt: a.occurredAt,
      action: a,
      environment: { id: "e1" },
      environmentCard: {},
      actionSourceLabel: "Manual",
      environmentSourceLabel: "Manual",
    }) as unknown as QuickLogTimelineEntry;

  it("is true for the ordinary action card and the grouped card", () => {
    expect(quickLogMemoryEntryShowsActionPhoto(actionEntry(plain))).toBe(true);
    expect(quickLogMemoryEntryShowsActionPhoto(groupedWith(plain))).toBe(true);
    expect(
      quickLogMemoryEntryShowsActionPhoto(
        actionEntry({ ...plain, aiDoctorPhase1Evidence: evidenceDetails("something_else") }),
      ),
    ).toBe(true);
  });

  it("is false when the Pheno receipt card or the AI Doctor evidence card takes over", () => {
    const withEvidence = {
      ...plain,
      aiDoctorPhase1Evidence: evidenceDetails(AI_DOCTOR_PHASE1_TIMELINE_KIND),
    };
    const withReceipt = { ...plain, phenoEvidenceReceipt: receipt };
    expect(quickLogMemoryEntryShowsActionPhoto(actionEntry(withEvidence))).toBe(false);
    expect(quickLogMemoryEntryShowsActionPhoto(groupedWith(withEvidence))).toBe(false);
    expect(quickLogMemoryEntryShowsActionPhoto(actionEntry(withReceipt))).toBe(false);
    expect(quickLogMemoryEntryShowsActionPhoto(groupedWith(withReceipt))).toBe(false);
  });

  it("is false for an environment-only entry and for nothing at all", () => {
    const environment = {
      kind: "environment",
      occurredAt: "2026-12-04T15:00:00.000Z",
      environment: { id: "e1" },
      environmentCard: {},
      environmentSourceLabel: "Manual",
    } as unknown as QuickLogTimelineEntry;
    expect(quickLogMemoryEntryShowsActionPhoto(environment)).toBe(false);
    expect(quickLogMemoryEntryShowsActionPhoto(null)).toBe(false);
    expect(quickLogMemoryEntryShowsActionPhoto(undefined)).toBe(false);
  });
});

describe("mapQuickLogMemoryPhotoDisplayUrls", () => {
  it("keeps only http(s) display URLs, never a stored path", () => {
    const urls = mapQuickLogMemoryPhotoDisplayUrls([
      { id: "d1", photo_url: "https://signed.example/a.jpg?token=t" },
      { id: "d2", photo_url: null },
      { id: "d3", photo_url: `${OWNER}/grow-1/d3.jpg` },
      { id: "d4", photo_url: "storage://diary-photos/owner-1/grow-1/d4.jpg" },
      { id: "d5", photo_url: "javascript:alert(1)" },
      { id: "", photo_url: "https://signed.example/blank.jpg" },
      { id: "d1", photo_url: "https://signed.example/second.jpg" },
      { photo_url: "https://signed.example/no-id.jpg" },
    ]);
    expect([...urls.entries()]).toEqual([["d1", "https://signed.example/a.jpg?token=t"]]);
    expect(mapQuickLogMemoryPhotoDisplayUrls(null).size).toBe(0);
  });
});

describe("resolveQuickLogMemoryPhotoView", () => {
  const photo = {
    diaryEntryId: "d1",
    entryAt: null,
    photoUrl: null,
    detailsPhotoUrl: `${OWNER}/grow-1/d1.jpg`,
  };
  const url = "https://signed.example/d1.jpg";
  const base = {
    displayUrlByDiaryEntryId: new Map<string, string>(),
    isResolving: false,
    failedLoadKeys: new Set<string>(),
  };

  it("is none for an entry without a photo, whatever else is true", () => {
    expect(
      resolveQuickLogMemoryPhotoView({
        ...base,
        action: { noteText: "No photo here" },
        isResolving: true,
        displayUrlByDiaryEntryId: new Map([["d1", url]]),
      }),
    ).toEqual({ status: "none" });
    expect(resolveQuickLogMemoryPhotoView({ ...base, action: null })).toEqual({ status: "none" });
    expect(resolveQuickLogMemoryPhotoView({ ...base, action: { photo: null } })).toEqual({
      status: "none",
    });
  });

  it("is ready with the caption as alt once a display URL exists", () => {
    expect(
      resolveQuickLogMemoryPhotoView({
        ...base,
        action: { photo, noteText: "  Canopy check  " },
        displayUrlByDiaryEntryId: new Map([["d1", url]]),
        // A background refresh must not hide an image that already has a URL.
        isResolving: true,
      }),
    ).toEqual({ status: "ready", diaryEntryId: "d1", url, alt: "Canopy check" });
  });

  it("is loading while signing, and unavailable when signing ends with no URL", () => {
    expect(
      resolveQuickLogMemoryPhotoView({ ...base, action: { photo }, isResolving: true }),
    ).toEqual({ status: "loading" });
    expect(resolveQuickLogMemoryPhotoView({ ...base, action: { photo } })).toEqual({
      status: "unavailable",
    });
  });

  it("is unavailable after that exact image failed, and retries a re-signed URL", () => {
    const failedLoadKeys = new Set([quickLogMemoryPhotoLoadKey("d1", url)]);
    expect(
      resolveQuickLogMemoryPhotoView({
        ...base,
        action: { photo },
        displayUrlByDiaryEntryId: new Map([["d1", url]]),
        failedLoadKeys,
      }),
    ).toEqual({ status: "unavailable" });
    const resigned = "https://signed.example/d1.jpg?token=new";
    expect(
      resolveQuickLogMemoryPhotoView({
        ...base,
        action: { photo },
        displayUrlByDiaryEntryId: new Map([["d1", resigned]]),
        failedLoadKeys,
      }),
    ).toMatchObject({ status: "ready", url: resigned });
  });
});

describe("buildQuickLogMemoryPhotoAlt", () => {
  it("uses the caption, and a plain label when there is none", () => {
    expect(buildQuickLogMemoryPhotoAlt("Top dressed.")).toBe("Top dressed.");
    expect(buildQuickLogMemoryPhotoAlt("  spaced  ")).toBe("spaced");
    expect(buildQuickLogMemoryPhotoAlt("")).toBe(QUICK_LOG_MEMORY_PHOTO_FALLBACK_ALT);
    expect(buildQuickLogMemoryPhotoAlt("   ")).toBe(QUICK_LOG_MEMORY_PHOTO_FALLBACK_ALT);
    expect(buildQuickLogMemoryPhotoAlt(null)).toBe(QUICK_LOG_MEMORY_PHOTO_FALLBACK_ALT);
    expect(buildQuickLogMemoryPhotoAlt(undefined)).toBe(QUICK_LOG_MEMORY_PHOTO_FALLBACK_ALT);
  });
});
