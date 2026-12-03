/**
 * #3112 item 1, re-confirmed by the Dec 3 new-grower walk on phone and
 * desktop: saving a photo from the Quick Log dialog's "All activity types"
 * Photo panel showed only the small "What was saved" list, while a Note saved
 * there raised a toast. A confirmed photo save now raises "Photo saved"; an
 * upload failure or a rejected diary row raises nothing success-like.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { clearLocalStorageForTest } from "./helpers/localStorageTestHelper";
import { QUICK_LOG_PHOTO_SAVED_TOAST_TITLE } from "@/lib/quickLogPhotoSavedToastRules";

const harness = vi.hoisted(() => ({
  plants: [] as Array<Record<string, unknown>>,
  tents: [] as Array<Record<string, unknown>>,
  rpc: vi.fn(),
  upload: vi.fn(),
  createPhotoEntry: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...args: unknown[]) => harness.rpc(...args),
    from: () => ({ update: () => ({ eq: vi.fn().mockResolvedValue({ error: null }) }) }),
    storage: {
      from: () => ({
        upload: (...args: unknown[]) => harness.upload(...args),
        remove: vi.fn().mockResolvedValue({ error: null }),
      }),
    },
  },
}));
vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/store/grows", () => ({
  useGrows: () => ({
    grows: [{ id: "g1", name: "Grow One", stage: "veg" }],
    activeGrow: { id: "g1", name: "Grow One", stage: "veg" },
    activeGrowId: "g1",
    setActiveGrowId: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-plants", () => ({ usePlants: () => ({ data: harness.plants }) }));
vi.mock("@/hooks/use-tents", () => ({ useTents: () => ({ data: harness.tents }) }));
vi.mock("@/lib/sensor", () => ({
  useLatestTentSensorSnapshot: () => ({
    status: "empty",
    snapshot: { status: "empty", source: null, captured_at: null, metrics: {} },
  }),
}));
vi.mock("@/hooks/usePhenoEvidenceCaptureContext", () => ({
  usePhenoEvidenceCaptureContext: () => ({ status: "disabled", context: null }),
}));
vi.mock("@/components/QuickLogSensorSnapshotStrip", () => ({ default: () => null }));
vi.mock("@/lib/quickLogPhotoDiaryEntry", () => ({
  createQuickLogPhotoDiaryEntry: (...args: unknown[]) => harness.createPhotoEntry(...args),
  hasConfirmedQuickLogPhotoDiaryEntryForOwner: vi.fn().mockResolvedValue(false),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() } }));

import QuickLog from "@/components/QuickLog";

const prefix = "quick-log-dialog-all-activities";
const prototype = Element.prototype as Element & { scrollIntoView?: () => void };
prototype.scrollIntoView ??= () => {};

function renderQuickLog(onOpenChange: (open: boolean) => void = () => {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <QuickLog open onOpenChange={onOpenChange} prefill={{ plantId: "p1", growId: "g1" }} />
    </QueryClientProvider>,
  );
}

async function choosePhotoAndSave() {
  await waitFor(() =>
    expect(screen.getByTestId("quick-log-target-card")).toHaveAttribute(
      "data-target-plant-id",
      "p1",
    ),
  );
  const pickerId = `${prefix}-picker-photo`;
  if (!screen.queryByTestId(pickerId)) {
    fireEvent.click(screen.getAllByRole("button", { name: "More activity types" })[0]);
  }
  fireEvent.click(screen.getByTestId(pickerId));
  await screen.findByTestId(`${prefix}-form`);
  const file = new File(["img-bytes"], "bud.jpg", { type: "image/jpeg" });
  fireEvent.change(screen.getByTestId(`${prefix}-photo-file`), { target: { files: [file] } });
  await screen.findByText(/Selected: bud\.jpg/);
  fireEvent.click(screen.getByTestId(`${prefix}-save`));
}

function photoSavedToastCalls() {
  return vi
    .mocked(toast.success)
    .mock.calls.filter(([title]) => title === QUICK_LOG_PHOTO_SAVED_TOAST_TITLE);
}

beforeEach(() => {
  clearLocalStorageForTest();
  window.sessionStorage.clear();
  vi.clearAllMocks();
  harness.plants = [{ id: "p1", name: "Plant One", grow_id: "g1", tent_id: "t1", stage: "veg" }];
  harness.tents = [{ id: "t1", name: "Tent One", grow_id: "g1" }];
  harness.rpc.mockResolvedValue({ data: { ok: true }, error: null });
  harness.upload.mockResolvedValue({ data: { path: "u1/g1/x.jpg" }, error: null });
  harness.createPhotoEntry.mockResolvedValue({ ok: true });
});
afterEach(cleanup);

describe("Quick Log dialog: Photo panel save confirmation", () => {
  it("shows a Photo saved toast once after a confirmed photo save", async () => {
    renderQuickLog();
    await choosePhotoAndSave();
    await screen.findByTestId(`${prefix}-saved-item`);
    await waitFor(() => expect(photoSavedToastCalls()).toHaveLength(1));
    expect(harness.upload).toHaveBeenCalledTimes(1);
    expect(harness.createPhotoEntry).toHaveBeenCalledTimes(1);
  });

  it("keeps the dialog open after a confirmed photo save", async () => {
    const onOpenChange = vi.fn();
    renderQuickLog(onOpenChange);
    await choosePhotoAndSave();
    await screen.findByTestId(`${prefix}-saved-item`);
    await waitFor(() => expect(photoSavedToastCalls()).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(onOpenChange.mock.calls.filter(([open]) => open === false)).toHaveLength(0);
  });

  it("shows no success toast when the diary row is rejected", async () => {
    harness.createPhotoEntry.mockResolvedValue({ ok: false, message: "Photo save was refused." });
    renderQuickLog();
    await choosePhotoAndSave();
    await screen.findByText(/Photo save was refused\./);
    expect(photoSavedToastCalls()).toHaveLength(0);
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.queryByTestId(`${prefix}-saved-item`)).toBeNull();
  });

  it("shows no success toast when the upload fails", async () => {
    harness.upload.mockResolvedValue({ data: null, error: { message: "bucket offline" } });
    renderQuickLog();
    await choosePhotoAndSave();
    await screen.findByText(/Photo upload failed: bucket offline/);
    expect(harness.createPhotoEntry).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("shows no success toast when the diary write is unconfirmed", async () => {
    harness.createPhotoEntry.mockResolvedValue({
      ok: false,
      message: "Could not confirm the photo attachment; it may still appear in history.",
      ambiguous: true,
    });
    renderQuickLog();
    await choosePhotoAndSave();
    await waitFor(() => expect(harness.createPhotoEntry).toHaveBeenCalledTimes(1));
    expect(photoSavedToastCalls()).toHaveLength(0);
    expect(toast.success).not.toHaveBeenCalled();
  });
});
