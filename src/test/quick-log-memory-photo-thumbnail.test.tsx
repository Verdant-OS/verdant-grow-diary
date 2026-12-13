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
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import QuickLogGroupedTimelineSection from "@/components/QuickLogGroupedTimelineSection";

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
    const answer = () => Promise.resolve({ data: rowsFor(table), error: null });
    const q: Record<string, unknown> = {};
    for (const method of ["select", "eq", "neq", "is", "not", "in", "or", "order"]) {
      q[method] = () => q;
    }
    q.limit = () => answer();
    q.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      answer().then(resolve, reject);
    return q;
  }
  return {
    supabase: {
      from: (table: string) => makeQuery(table),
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
