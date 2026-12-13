/**
 * QuickLog memory — a Water or Note saved with a photo shows that photo.
 *
 * Bug (Cheek, 2026-12-13, tent page): a Quick Log Note saved with a photo
 * rendered caption-only in "QuickLog memory" (zero <img> in
 * quick-log-grouped-card), while the grow's Timeline showed the same entry's
 * image through a signed diary-photos URL.
 *
 * The card reads the action row; the photo reference sits on the diary row
 * that names that action's id. These tests drive the real section, the real
 * read hook and the real owner-checked signing hook against a stubbed
 * Supabase client, so the reference travels the whole read path.
 *
 * The stub honours the two soft-delete filters the read hook sends
 * (`grow_events.is_deleted = false`, `diary_entries.retracted_at IS NULL`) and
 * answers the Correct and Retract RPCs the way the database does, so a
 * retracted entry really leaves the list. Scope filters (tent, plant) stay
 * unfiltered on purpose: the rules, not the query, must reject a foreign row.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import QuickLogGroupedTimelineSection from "@/components/QuickLogGroupedTimelineSection";
import { AI_DOCTOR_PHASE1_TIMELINE_KIND } from "@/lib/aiDoctorPhase1TimelineDraft";
import {
  PHENO_EVIDENCE_RECEIPT_KIND,
  PHENO_EVIDENCE_RECEIPT_VERSION,
} from "@/lib/phenoEvidenceCaptureRules";
import { MemoryRouter } from "@/lib/react-router-compat";

const OWNER = "owner-1";
const TENT = "tent-1";
const PLANT = "plant-1";

type Json = Record<string, unknown>;

const backend = vi.hoisted(() => ({
  growEvents: [] as Record<string, unknown>[],
  diaryRows: [] as Record<string, unknown>[],
  /** Every batch of paths the section asked storage to sign. */
  signCalls: [] as string[][],
  /** Paths storage answers without a URL (the object is gone). */
  unsignablePaths: new Set<string>(),
  /** The whole signing call fails. */
  signBatchError: false,
  /** When set, signing waits for this promise before answering. */
  signGate: null as Promise<void> | null,
  /** Every RPC the section sent, in order. */
  rpcCalls: [] as { name: string; args: Record<string, unknown> }[],
}));

// One stable auth value: hooks key effects and queries on the user object.
const auth = vi.hoisted(() => ({ user: { id: "owner-1" }, loading: false }));
vi.mock("@/store/auth", () => ({ useAuth: () => auth }));

vi.mock("@/integrations/supabase/client", () => {
  function rowsFor(table: string) {
    if (table === "grow_events") return backend.growEvents;
    if (table === "diary_entries") return backend.diaryRows;
    return [];
  }
  function makeQuery(table: string) {
    // Only the soft-delete filters narrow the answer; see the file header.
    const keep: Array<(row: Record<string, unknown>) => boolean> = [];
    const answer = () =>
      Promise.resolve({
        data: rowsFor(table).filter((row) => keep.every((test) => test(row))),
        error: null,
      });
    const q: Record<string, unknown> = {};
    for (const method of ["select", "neq", "not", "in", "or", "order"]) {
      q[method] = () => q;
    }
    q.eq = (column: string, value: unknown) => {
      if (column === "is_deleted") keep.push((row) => (row.is_deleted ?? false) === value);
      return q;
    };
    q.is = (column: string, value: unknown) => {
      if (column === "retracted_at") keep.push((row) => (row.retracted_at ?? null) === value);
      return q;
    };
    q.limit = () => answer();
    q.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      answer().then(resolve, reject);
    return q;
  }
  function linkedActionId(row: Record<string, unknown>): unknown {
    const details = row.details;
    if (!details || typeof details !== "object") return null;
    return (details as Record<string, unknown>).linked_grow_event_id;
  }
  return {
    supabase: {
      from: (table: string) => makeQuery(table),
      // What quicklog_retract_entry and quicklog_correct_entry do to the rows
      // this section reads: a retraction tombstones the action and its diary
      // rows; a note correction rewrites the caption and nothing else.
      rpc: async (name: string, args: Record<string, unknown>) => {
        backend.rpcCalls.push({ name, args });
        const actionId = typeof args.p_grow_event_id === "string" ? args.p_grow_event_id : "";
        const event = backend.growEvents.find((row) => row.id === actionId);
        if (!event) return { data: { ok: false, reason: "not_found" }, error: null };
        const linked = backend.diaryRows.filter((row) => linkedActionId(row) === actionId);
        if (name === "quicklog_retract_entry") {
          event.is_deleted = true;
          for (const row of linked) row.retracted_at = "2026-12-13T12:30:00.000Z";
        } else if (name === "quicklog_correct_entry") {
          const changes = args.p_changes;
          if (changes && typeof changes === "object") {
            const note = (changes as Record<string, unknown>).note;
            if (typeof note === "string") event.note = note;
          }
        }
        return {
          data: {
            ok: true,
            revision_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
            revision_no: 1,
            grow_event_id: actionId,
            diary_entry_ids: linked.map((row) => row.id),
          },
          error: null,
        };
      },
      storage: {
        from: () => ({
          createSignedUrls: async (paths: string[]) => {
            backend.signCalls.push([...paths]);
            if (backend.signGate) await backend.signGate;
            if (backend.signBatchError) return { data: null, error: { message: "nope" } };
            return {
              data: paths.map((path) =>
                backend.unsignablePaths.has(path)
                  ? { path, signedUrl: "", error: "Object not found" }
                  : { path, signedUrl: `https://signed.example/${path}?token=t`, error: null },
              ),
              error: null,
            };
          },
        }),
      },
    },
  };
});

function note(id: string, occurredAt: string, text: string | null, overrides: Json = {}): Json {
  return {
    id,
    plant_id: null,
    tent_id: TENT,
    occurred_at: occurredAt,
    event_type: "observation",
    source: "manual",
    note: text,
    is_deleted: false,
    ...overrides,
  };
}

/** The diary row the Quick Log save writes beside its action. */
function companion(id: string, actionId: string, photoPath: string | null, overrides: Json = {}) {
  return {
    id,
    plant_id: null,
    tent_id: TENT,
    grow_id: "grow-1",
    entry_at: "2026-12-04T15:00:00.000Z",
    photo_url: null,
    details: {
      quick_log_version: 1,
      linked_grow_event_id: actionId,
      ...(photoPath ? { photo_url: photoPath } : {}),
    },
    ...overrides,
  };
}

function renderSection(props: Parameters<typeof QuickLogGroupedTimelineSection>[0]) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <QuickLogGroupedTimelineSection {...props} />
    </QueryClientProvider>,
  );
}

/** The same section inside a router, for card variants that render a link. */
function renderSectionInRouter(props: Parameters<typeof QuickLogGroupedTimelineSection>[0]) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <QuickLogGroupedTimelineSection {...props} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Waits until the card for this action is the given card variant. */
async function cardOfKind(actionId: string, entryKind: string): Promise<HTMLElement> {
  const find = () =>
    screen
      .queryAllByTestId("quick-log-grouped-card")
      .find(
        (el) =>
          el.getAttribute("data-action-id") === actionId &&
          el.getAttribute("data-entry-kind") === entryKind,
      );
  await waitFor(() => expect(find()).toBeTruthy());
  const card = find();
  if (!card) throw new Error(`no ${entryKind} card for ${actionId}`);
  return card;
}

function hasCardFor(actionId: string): boolean {
  return screen
    .queryAllByTestId("quick-log-grouped-card")
    .some((el) => el.getAttribute("data-action-id") === actionId);
}

/** The caption the card for this action shows right now, or null. */
function captionOf(actionId: string): string | null {
  const card = screen
    .queryAllByTestId("quick-log-grouped-card")
    .find((el) => el.getAttribute("data-action-id") === actionId);
  if (!card) return null;
  return within(card).queryByTestId("quick-log-grouped-action-note")?.textContent ?? null;
}

const PHOTO_TEST_IDS = [
  "quick-log-grouped-action-photo",
  "quick-log-grouped-action-photo-open",
  "quick-log-grouped-action-photo-loading",
  "quick-log-grouped-action-photo-unavailable",
] as const;

async function cardFor(actionId: string): Promise<HTMLElement> {
  await waitFor(() =>
    expect(screen.getByTestId("quick-log-grouped-timeline-list")).toBeInTheDocument(),
  );
  const card = screen
    .getAllByTestId("quick-log-grouped-card")
    .find((el) => el.getAttribute("data-action-id") === actionId);
  if (!card) throw new Error(`no QuickLog memory card for ${actionId}`);
  return card;
}

/** Waits for the card's thumbnail and returns the address it loads. */
async function findPhotoSrc(card: HTMLElement): Promise<string | null> {
  const img = await within(card).findByTestId("quick-log-grouped-action-photo");
  return img.getAttribute("src");
}

const PHOTO_PATH = `${OWNER}/grow-1/1765638000000.jpg`;
const SIGNED_URL = `https://signed.example/${PHOTO_PATH}?token=t`;

beforeEach(() => {
  backend.growEvents = [];
  backend.diaryRows = [];
  backend.signCalls = [];
  backend.unsignablePaths = new Set();
  backend.signBatchError = false;
  backend.signGate = null;
  backend.rpcCalls = [];
});

afterEach(async () => {
  await act(async () => {
    cleanup();
    // Radix restores focus in a queued task when a dialog unmounts. Let it run
    // while this test's document is still the current one.
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  });
});

describe("QuickLog memory photo thumbnail — tent page", () => {
  it("a note saved with a photo renders an <img>; a note without one renders none", async () => {
    backend.growEvents = [
      note("note-photo", "2026-12-13T11:00:00.000Z", "Canopy check"),
      note("note-plain", "2026-12-04T15:00:00.000Z", "Top dressed."),
    ];
    backend.diaryRows = [
      companion("diary-photo", "note-photo", PHOTO_PATH),
      companion("diary-plain", "note-plain", null),
    ];
    renderSection({ scope: "tent", tentId: TENT });

    const photoCard = await cardFor("note-photo");
    const img = await within(photoCard).findByTestId("quick-log-grouped-action-photo");
    expect(img.tagName).toBe("IMG");
    expect(img.getAttribute("src")).toBe(SIGNED_URL);
    // alt is the caption, and the image is lazy-loaded.
    expect(img.getAttribute("alt")).toBe("Canopy check");
    expect(img.getAttribute("loading")).toBe("lazy");
    // The caption is still there beside the photo.
    expect(within(photoCard).getByTestId("quick-log-grouped-action-note").textContent).toBe(
      "Canopy check",
    );

    // The entry without a photo looks as it did: caption, no image, no photo UI.
    const plainCard = await cardFor("note-plain");
    expect(plainCard.querySelectorAll("img")).toHaveLength(0);
    expect(within(plainCard).getByTestId("quick-log-grouped-action-title").textContent).toBe(
      "Note",
    );
    expect(within(plainCard).getByTestId("quick-log-grouped-action-source").textContent).toBe(
      "Manual",
    );
    expect(within(plainCard).getByTestId("quick-log-grouped-action-note").textContent).toBe(
      "Top dressed.",
    );
    for (const id of [
      "quick-log-grouped-action-photo-open",
      "quick-log-grouped-action-photo-loading",
      "quick-log-grouped-action-photo-unavailable",
    ]) {
      expect(within(plainCard).queryByTestId(id)).toBeNull();
    }

    // Exactly one image in the whole list, and only the owner's path was signed.
    expect(
      screen.getByTestId("quick-log-grouped-timeline-list").querySelectorAll("img"),
    ).toHaveLength(1);
    expect(backend.signCalls).toEqual([[PHOTO_PATH]]);
  });

  it("tapping the thumbnail opens the full image, with the caption, and closes again", async () => {
    backend.growEvents = [note("note-photo", "2026-12-13T11:00:00.000Z", "Canopy check")];
    backend.diaryRows = [companion("diary-photo", "note-photo", PHOTO_PATH)];
    renderSection({ scope: "tent", tentId: TENT });

    const card = await cardFor("note-photo");
    const open = await within(card).findByTestId("quick-log-grouped-action-photo-open");
    expect(open.tagName).toBe("BUTTON");
    expect(open.getAttribute("aria-label")).toBe("Open photo: Canopy check");
    expect(screen.queryByTestId("timeline-photo-lightbox")).toBeNull();

    fireEvent.click(open);
    const full = await screen.findByTestId("timeline-photo-lightbox-image");
    expect(full.getAttribute("src")).toBe(SIGNED_URL);
    expect(screen.getByTestId("timeline-photo-lightbox-caption").textContent).toBe("Canopy check");

    fireEvent.click(screen.getByTestId("timeline-photo-lightbox-close"));
    await waitFor(() => expect(screen.queryByTestId("timeline-photo-lightbox")).toBeNull());
    // The card and its thumbnail are untouched by opening and closing.
    expect(await findPhotoSrc(card)).toBe(SIGNED_URL);
  });

  it("the viewer steps through photo cards in the order they are shown", async () => {
    const olderPath = `${OWNER}/grow-1/1764860400000.jpg`;
    backend.growEvents = [
      note("note-new", "2026-12-13T11:00:00.000Z", "Newer photo"),
      note("note-plain", "2026-12-10T11:00:00.000Z", "No photo"),
      note("note-old", "2026-12-04T15:00:00.000Z", "Older photo"),
    ];
    backend.diaryRows = [
      companion("diary-old", "note-old", olderPath),
      companion("diary-new", "note-new", PHOTO_PATH),
    ];
    renderSection({ scope: "tent", tentId: TENT });

    const newest = await cardFor("note-new");
    fireEvent.click(await within(newest).findByTestId("quick-log-grouped-action-photo-open"));
    expect(screen.getByTestId("timeline-photo-lightbox-counter").textContent).toBe("1 of 2");
    expect(screen.queryByTestId("timeline-photo-lightbox-prev")).toBeNull();

    fireEvent.click(screen.getByTestId("timeline-photo-lightbox-next"));
    expect(screen.getByTestId("timeline-photo-lightbox-image").getAttribute("src")).toBe(
      `https://signed.example/${olderPath}?token=t`,
    );
    expect(screen.getByTestId("timeline-photo-lightbox-caption").textContent).toBe("Older photo");
    expect(screen.getByTestId("timeline-photo-lightbox-counter").textContent).toBe("2 of 2");
  });

  it("shows a placeholder while the link is being signed, then the image", async () => {
    let release: () => void = () => undefined;
    backend.signGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    backend.growEvents = [note("note-photo", "2026-12-13T11:00:00.000Z", "Canopy check")];
    backend.diaryRows = [companion("diary-photo", "note-photo", PHOTO_PATH)];
    renderSection({ scope: "tent", tentId: TENT });

    const card = await cardFor("note-photo");
    await within(card).findByTestId("quick-log-grouped-action-photo-loading");
    expect(card.querySelectorAll("img")).toHaveLength(0);
    expect(within(card).getByTestId("quick-log-grouped-action-note").textContent).toBe(
      "Canopy check",
    );

    release();
    const img = await within(card).findByTestId("quick-log-grouped-action-photo");
    expect(img.getAttribute("src")).toBe(SIGNED_URL);
    expect(within(card).queryByTestId("quick-log-grouped-action-photo-loading")).toBeNull();
  });

  it("a failed signing call keeps the caption and says the photo is unavailable", async () => {
    backend.signBatchError = true;
    backend.growEvents = [note("note-photo", "2026-12-13T11:00:00.000Z", "Canopy check")];
    backend.diaryRows = [companion("diary-photo", "note-photo", PHOTO_PATH)];
    renderSection({ scope: "tent", tentId: TENT });

    const card = await cardFor("note-photo");
    // The signing hook retries once before it reports the failure.
    await within(card).findByTestId(
      "quick-log-grouped-action-photo-unavailable",
      {},
      { timeout: 6000 },
    );
    expect(card.querySelectorAll("img")).toHaveLength(0);
    expect(within(card).queryByTestId("quick-log-grouped-action-photo-open")).toBeNull();
    expect(within(card).getByTestId("quick-log-grouped-action-title").textContent).toBe("Note");
    expect(within(card).getByTestId("quick-log-grouped-action-note").textContent).toBe(
      "Canopy check",
    );
  }, 10000);

  it("one missing photo object does not hide the other cards' photos", async () => {
    const gonePath = `${OWNER}/grow-1/gone.jpg`;
    backend.unsignablePaths = new Set([gonePath]);
    backend.growEvents = [
      note("note-ok", "2026-12-13T11:00:00.000Z", "Still here"),
      note("note-gone", "2026-12-04T15:00:00.000Z", "Object removed"),
    ];
    backend.diaryRows = [
      companion("diary-ok", "note-ok", PHOTO_PATH),
      companion("diary-gone", "note-gone", gonePath),
    ];
    renderSection({ scope: "tent", tentId: TENT });

    const ok = await cardFor("note-ok");
    expect(await findPhotoSrc(ok)).toBe(SIGNED_URL);
    const gone = await cardFor("note-gone");
    await within(gone).findByTestId("quick-log-grouped-action-photo-unavailable");
    expect(gone.querySelectorAll("img")).toHaveLength(0);
    expect(within(gone).getByTestId("quick-log-grouped-action-note").textContent).toBe(
      "Object removed",
    );
  });

  it("an image that fails to load gives way to the unavailable line", async () => {
    backend.growEvents = [note("note-photo", "2026-12-13T11:00:00.000Z", "Canopy check")];
    backend.diaryRows = [companion("diary-photo", "note-photo", PHOTO_PATH)];
    renderSection({ scope: "tent", tentId: TENT });

    const card = await cardFor("note-photo");
    fireEvent.error(await within(card).findByTestId("quick-log-grouped-action-photo"));
    await within(card).findByTestId("quick-log-grouped-action-photo-unavailable");
    expect(card.querySelectorAll("img")).toHaveLength(0);
    expect(within(card).getByTestId("quick-log-grouped-action-note").textContent).toBe(
      "Canopy check",
    );
  });

  it("never asks storage to sign a path outside the viewer's own folder", async () => {
    const foreignPath = "someone-else/grow-9/1765638000000.jpg";
    backend.growEvents = [note("note-foreign", "2026-12-13T11:00:00.000Z", "Not my object")];
    backend.diaryRows = [companion("diary-foreign", "note-foreign", foreignPath)];
    renderSection({ scope: "tent", tentId: TENT });

    const card = await cardFor("note-foreign");
    await within(card).findByTestId("quick-log-grouped-action-photo-unavailable");
    expect(card.querySelectorAll("img")).toHaveLength(0);
    expect(backend.signCalls.flat()).not.toContain(foreignPath);
    expect(backend.signCalls).toEqual([]);
  });

  it("never signs a folder whose name only starts with the viewer's id", async () => {
    // "owner-1-evil" and "owner-10" both start with "owner-1" and are not it.
    const siblingPaths = [`${OWNER}-evil/grow-1/1765638000000.jpg`, `${OWNER}0/grow-1/a.jpg`];
    backend.growEvents = [
      note("note-sibling-a", "2026-12-13T11:00:00.000Z", "Sibling folder"),
      note("note-sibling-b", "2026-12-04T15:00:00.000Z", "Longer id"),
    ];
    backend.diaryRows = [
      companion("diary-sibling-a", "note-sibling-a", siblingPaths[0]),
      companion("diary-sibling-b", "note-sibling-b", siblingPaths[1]),
    ];
    renderSection({ scope: "tent", tentId: TENT });

    for (const actionId of ["note-sibling-a", "note-sibling-b"]) {
      const card = await cardFor(actionId);
      await within(card).findByTestId("quick-log-grouped-action-photo-unavailable");
      expect(card.querySelectorAll("img")).toHaveLength(0);
      expect(within(card).queryByTestId("quick-log-grouped-action-photo-open")).toBeNull();
    }
    expect(backend.signCalls).toEqual([]);
  });

  it("a photo row for another tent or plant never attaches to this card", async () => {
    backend.growEvents = [note("note-photo", "2026-12-13T11:00:00.000Z", "Canopy check")];
    backend.diaryRows = [
      companion("diary-other-tent", "note-photo", PHOTO_PATH, { tent_id: "tent-2" }),
      companion("diary-other-plant", "note-photo", PHOTO_PATH, { plant_id: "plant-9" }),
    ];
    renderSection({ scope: "tent", tentId: TENT });

    const card = await cardFor("note-photo");
    await waitFor(() =>
      expect(within(card).getByTestId("quick-log-grouped-action-note").textContent).toBe(
        "Canopy check",
      ),
    );
    expect(card.querySelectorAll("img")).toHaveLength(0);
    expect(within(card).queryByTestId("quick-log-grouped-action-photo-unavailable")).toBeNull();
    expect(backend.signCalls).toEqual([]);
  });

  it("reads a top-level photo_url, and shows an https photo without signing", async () => {
    backend.growEvents = [
      note("note-top", "2026-12-13T11:00:00.000Z", "Stored on the column"),
      note("note-https", "2026-12-04T15:00:00.000Z", "Already a web address"),
    ];
    backend.diaryRows = [
      companion("diary-top", "note-top", null, { photo_url: PHOTO_PATH }),
      companion("diary-https", "note-https", null, {
        photo_url: "https://photos.example/legacy.jpg",
      }),
    ];
    renderSection({ scope: "tent", tentId: TENT });

    const top = await cardFor("note-top");
    expect(await findPhotoSrc(top)).toBe(SIGNED_URL);
    const https = await cardFor("note-https");
    expect(await findPhotoSrc(https)).toBe("https://photos.example/legacy.jpg");
    expect(backend.signCalls).toEqual([[PHOTO_PATH]]);
  });

  it("a photo note with no caption still gets a thumbnail with a plain alt", async () => {
    backend.growEvents = [note("note-bare", "2026-12-13T11:00:00.000Z", null)];
    backend.diaryRows = [companion("diary-bare", "note-bare", PHOTO_PATH)];
    renderSection({ scope: "tent", tentId: TENT });

    const card = await cardFor("note-bare");
    const img = await within(card).findByTestId("quick-log-grouped-action-photo");
    expect(img.getAttribute("alt")).toBe("Quick Log photo");
    expect(within(card).queryByTestId("quick-log-grouped-action-note")).toBeNull();
  });
});

describe("QuickLog memory photo thumbnail — plant page uses the same section", () => {
  it("a plant's photo note renders its image; its plain note renders none", async () => {
    backend.growEvents = [
      note("note-photo", "2026-12-13T11:00:00.000Z", "Leaf close-up", { plant_id: PLANT }),
      note("note-plain", "2026-12-04T15:00:00.000Z", "Watered in.", { plant_id: PLANT }),
    ];
    backend.diaryRows = [
      companion("diary-photo", "note-photo", PHOTO_PATH, { plant_id: PLANT }),
      companion("diary-plain", "note-plain", null, { plant_id: PLANT }),
    ];
    renderSection({ scope: "plant", plantId: PLANT, tentId: TENT });

    const photoCard = await cardFor("note-photo");
    const img = await within(photoCard).findByTestId("quick-log-grouped-action-photo");
    expect(img.getAttribute("src")).toBe(SIGNED_URL);
    expect(img.getAttribute("alt")).toBe("Leaf close-up");
    expect((await cardFor("note-plain")).querySelectorAll("img")).toHaveLength(0);
  });
});

describe("QuickLog memory photo viewer — only photos whose card shows a thumbnail", () => {
  it("leaves an AI Doctor evidence card's photo out of the viewer", async () => {
    const evidencePath = `${OWNER}/grow-1/1765627200000.jpg`;
    backend.growEvents = [
      note("note-evidence", "2026-12-13T12:00:00.000Z", "Lower leaves yellowing"),
      note("note-photo", "2026-12-13T11:00:00.000Z", "Canopy check"),
    ];
    backend.diaryRows = [
      companion("diary-evidence", "note-evidence", evidencePath, {
        entry_at: "2026-12-13T12:00:00.000Z",
        details: {
          kind: AI_DOCTOR_PHASE1_TIMELINE_KIND,
          quick_log_version: 1,
          linked_grow_event_id: "note-evidence",
          photo_url: evidencePath,
          result: { summary: "Saved evidence summary." },
        },
      }),
      companion("diary-photo", "note-photo", PHOTO_PATH),
    ];
    renderSectionInRouter({ scope: "tent", tentId: TENT });

    // The evidence card replaces the action card and has no place for a photo.
    const evidenceCard = await cardOfKind("note-evidence", "ai-doctor-phase1-evidence");
    expect(
      within(evidenceCard).getByTestId("ai-doctor-phase1-timeline-evidence-card"),
    ).toBeInTheDocument();
    expect(evidenceCard.querySelectorAll("img")).toHaveLength(0);
    for (const id of PHOTO_TEST_IDS) {
      expect(within(evidenceCard).queryByTestId(id)).toBeNull();
    }

    // The ordinary photo note is the only stop in the viewer.
    const photoCard = await cardOfKind("note-photo", "action");
    fireEvent.click(await within(photoCard).findByTestId("quick-log-grouped-action-photo-open"));
    expect(
      (await screen.findByTestId("timeline-photo-lightbox-image")).getAttribute("src"),
    ).toBe(SIGNED_URL);
    expect(screen.getByTestId("timeline-photo-lightbox-counter").textContent).toBe("1 of 1");
    expect(screen.queryByTestId("timeline-photo-lightbox-prev")).toBeNull();
    expect(screen.queryByTestId("timeline-photo-lightbox-next")).toBeNull();
  });

  it("leaves a Pheno receipt card's photo out of the viewer", async () => {
    const phenoPath = `${OWNER}/grow-1/1765627200001.jpg`;
    backend.growEvents = [
      note("note-pheno", "2026-12-13T12:00:00.000Z", "Strong lateral branching.", {
        plant_id: PLANT,
      }),
      note("note-photo", "2026-12-13T11:00:00.000Z", "Leaf close-up", { plant_id: PLANT }),
    ];
    backend.diaryRows = [
      companion("diary-pheno", "note-pheno", phenoPath, {
        plant_id: PLANT,
        entry_at: "2026-12-13T12:00:00.000Z",
        photo_url: phenoPath,
        details: {
          kind: PHENO_EVIDENCE_RECEIPT_KIND,
          receipt_version: PHENO_EVIDENCE_RECEIPT_VERSION,
          source: "manual",
          evidence_only: true,
          hunt_id: "hunt-1",
          evidence_goal: "structure",
          stage: "flower",
          automatic_selection: false,
          action_queue_created: false,
          device_control: false,
          quick_log_version: 1,
          linked_grow_event_id: "note-pheno",
        },
      }),
      companion("diary-photo", "note-photo", PHOTO_PATH, { plant_id: PLANT }),
    ];
    renderSectionInRouter({ scope: "plant", plantId: PLANT, tentId: TENT });

    const phenoCard = await cardOfKind("note-pheno", "pheno-evidence-receipt");
    expect(within(phenoCard).getByTestId("pheno-evidence-timeline-card")).toBeInTheDocument();
    expect(phenoCard.querySelectorAll("img")).toHaveLength(0);
    for (const id of PHOTO_TEST_IDS) {
      expect(within(phenoCard).queryByTestId(id)).toBeNull();
    }

    const photoCard = await cardOfKind("note-photo", "action");
    fireEvent.click(await within(photoCard).findByTestId("quick-log-grouped-action-photo-open"));
    expect(
      (await screen.findByTestId("timeline-photo-lightbox-image")).getAttribute("src"),
    ).toBe(SIGNED_URL);
    expect(screen.getByTestId("timeline-photo-lightbox-counter").textContent).toBe("1 of 1");
    expect(screen.queryByTestId("timeline-photo-lightbox-prev")).toBeNull();
    expect(screen.queryByTestId("timeline-photo-lightbox-next")).toBeNull();
  });
});

describe("QuickLog memory photo thumbnail — Correct and Retract beside it", () => {
  const ACTION_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const DIARY_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

  function seedPhotoNoteAndPlainNote() {
    backend.growEvents = [
      note(ACTION_ID, "2026-12-13T11:00:00.000Z", "Canopy check"),
      note("note-plain", "2026-12-04T15:00:00.000Z", "Top dressed."),
    ];
    backend.diaryRows = [
      companion(DIARY_ID, ACTION_ID, PHOTO_PATH),
      companion("diary-plain", "note-plain", null),
    ];
  }

  it("a photo card keeps its Correct and Retract controls", async () => {
    seedPhotoNoteAndPlainNote();
    renderSection({ scope: "tent", tentId: TENT });

    const card = await cardFor(ACTION_ID);
    expect(await findPhotoSrc(card)).toBe(SIGNED_URL);
    for (const id of ["quicklog-entry-correct-button", "quicklog-entry-retract-button"]) {
      const control = within(card).getByTestId(id);
      expect(control.tagName).toBe("BUTTON");
      expect(control).not.toBeDisabled();
    }
    // Looking at the photo sends nothing.
    expect(backend.rpcCalls).toEqual([]);
  });

  it("retracting a photo note sends the usual retraction, and the card and photo go", async () => {
    seedPhotoNoteAndPlainNote();
    renderSection({ scope: "tent", tentId: TENT });

    const card = await cardFor(ACTION_ID);
    expect(await findPhotoSrc(card)).toBe(SIGNED_URL);
    fireEvent.click(within(card).getByTestId("quicklog-entry-retract-button"));
    fireEvent.click(await screen.findByTestId("quicklog-retract-reason-accidental"));
    fireEvent.click(screen.getByTestId("quicklog-retract-confirm"));

    await waitFor(() => expect(hasCardFor(ACTION_ID)).toBe(false));
    // One retraction, for the action row, with no photo or diary id attached.
    expect(backend.rpcCalls.map((call) => call.name)).toEqual(["quicklog_retract_entry"]);
    expect(backend.rpcCalls[0].args.p_grow_event_id).toBe(ACTION_ID);
    expect(backend.rpcCalls[0].args.p_diary_entry_id).toBeUndefined();
    // The other entry is untouched and no image is left in the list.
    const plainCard = await cardFor("note-plain");
    expect(within(plainCard).getByTestId("quick-log-grouped-action-note").textContent).toBe(
      "Top dressed.",
    );
    expect(
      screen.getByTestId("quick-log-grouped-timeline-list").querySelectorAll("img"),
    ).toHaveLength(0);
  });

  it("correcting the caption keeps the same photo and updates its alt text", async () => {
    seedPhotoNoteAndPlainNote();
    renderSection({ scope: "tent", tentId: TENT });

    const card = await cardFor(ACTION_ID);
    expect(await findPhotoSrc(card)).toBe(SIGNED_URL);
    fireEvent.click(within(card).getByTestId("quicklog-entry-correct-button"));
    const noteInput = await screen.findByTestId("quicklog-correct-note-input");
    expect(noteInput).toHaveValue("Canopy check");
    fireEvent.click(screen.getByTestId("quicklog-correct-reason-typo"));
    fireEvent.change(noteInput, { target: { value: "Canopy check, lower fans" } });
    fireEvent.click(screen.getByTestId("quicklog-correct-save"));

    await waitFor(() => expect(captionOf(ACTION_ID)).toBe("Canopy check, lower fans"));
    // The correction names the action and changes the note only.
    expect(backend.rpcCalls.map((call) => call.name)).toEqual(["quicklog_correct_entry"]);
    expect(backend.rpcCalls[0].args.p_grow_event_id).toBe(ACTION_ID);
    expect(backend.rpcCalls[0].args.p_changes).toEqual({ note: "Canopy check, lower fans" });
    // Same photo, new caption as its alt text, and no other path was signed.
    const corrected = await cardFor(ACTION_ID);
    const img = await within(corrected).findByTestId("quick-log-grouped-action-photo");
    expect(img.getAttribute("src")).toBe(SIGNED_URL);
    await waitFor(() => expect(img.getAttribute("alt")).toBe("Canopy check, lower fans"));
    expect([...new Set(backend.signCalls.flat())]).toEqual([PHOTO_PATH]);
  });

  it("a retracted diary photo row puts no photo on a live entry", async () => {
    backend.growEvents = [note("note-live", "2026-12-13T11:00:00.000Z", "Canopy check")];
    backend.diaryRows = [
      companion("diary-retracted", "note-live", PHOTO_PATH, {
        retracted_at: "2026-12-13T12:30:00.000Z",
      }),
    ];
    renderSection({ scope: "tent", tentId: TENT });

    const card = await cardFor("note-live");
    await waitFor(() =>
      expect(within(card).getByTestId("quick-log-grouped-action-note").textContent).toBe(
        "Canopy check",
      ),
    );
    expect(card.querySelectorAll("img")).toHaveLength(0);
    for (const id of PHOTO_TEST_IDS) {
      expect(within(card).queryByTestId(id)).toBeNull();
    }
    expect(backend.signCalls).toEqual([]);
  });

  it("a retracted photo note is not listed and its photo is never signed", async () => {
    backend.growEvents = [
      note("note-retracted", "2026-12-13T11:00:00.000Z", "Canopy check", { is_deleted: true }),
      note("note-plain", "2026-12-04T15:00:00.000Z", "Top dressed."),
    ];
    backend.diaryRows = [
      companion("diary-retracted", "note-retracted", PHOTO_PATH, {
        retracted_at: "2026-12-13T12:30:00.000Z",
      }),
      companion("diary-plain", "note-plain", null),
    ];
    renderSection({ scope: "tent", tentId: TENT });

    const plainCard = await cardFor("note-plain");
    expect(plainCard.querySelectorAll("img")).toHaveLength(0);
    expect(hasCardFor("note-retracted")).toBe(false);
    expect(
      screen.getByTestId("quick-log-grouped-timeline-list").querySelectorAll("img"),
    ).toHaveLength(0);
    expect(backend.signCalls).toEqual([]);
  });
});
