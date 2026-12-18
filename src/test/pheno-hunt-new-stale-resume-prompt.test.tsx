/**
 * "Resumed your unsaved setup" must only appear when the grower left real setup work behind.
 *
 * The page fills in a default hunt name by itself. That name alone is not unsaved work:
 * it must not be stored as a draft, and an older stored draft holding only that name must
 * not be announced as a resumed setup (after creating a hunt, after "Discard draft", or on
 * a first visit where nothing was entered).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "@/lib/react-router-compat";
import { resolveEntitlements } from "@/lib/entitlements/resolveEntitlements";
import type { BillingSubscriptionRow } from "@/lib/entitlements/types";
import {
  clearLocalStorageForTest,
  getLocalStorageItemForTest,
  setLocalStorageItemForTest,
} from "@/test/helpers/localStorageTestHelper";

const NOW = new Date("2026-08-01T00:00:00Z");

const createPhenoHuntMock = vi.hoisted(() =>
  vi.fn(async () => ({
    huntId: "hunt-1",
    taggedPlantIds: ["p1", "p2"],
  })),
);

const supabaseMock = vi.hoisted(() => {
  const growRow = { id: "grow-1", name: "Basement A" };
  const plantRows = [
    { id: "p1", name: "Plant A", strain: "OG", tent_id: null },
    { id: "p2", name: "Plant B", strain: "Haze", tent_id: null },
  ];
  function makeQuery(table: string) {
    const chain: Record<string, unknown> = {};
    const self = () => chain;
    chain.select = self;
    chain.eq = self;
    chain.or = self;
    chain.maybeSingle = async () => ({
      data: table === "grows" ? growRow : null,
      error: null,
    });
    chain.then = (onFulfilled: (value: unknown) => unknown) =>
      Promise.resolve({
        data: table === "plants" ? plantRows : null,
        error: null,
      }).then(onFulfilled);
    return chain;
  }
  return { from: (table: string) => makeQuery(table) };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: supabaseMock,
}));

vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: { id: "u1" }, loading: false }),
}));

vi.mock("@/hooks/useMyEntitlements", () => ({
  useMyEntitlements: () => {
    const row: BillingSubscriptionRow = {
      id: "r",
      user_id: "u1",
      plan_id: "pro_monthly",
      status: "active",
      provider: "paddle",
      provider_customer_id: null,
      provider_subscription_id: null,
      current_period_end: "2027-01-01T00:00:00Z",
      cancel_at_period_end: false,
      founder_number: null,
      created_at: "",
      updated_at: "",
    };
    return {
      loading: false,
      lookupFailed: false,
      entitlement: resolveEntitlements(row, NOW),
      refetch: async () => {},
    };
  },
}));

vi.mock("@/lib/phenoHuntService", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/phenoHuntService")>("@/lib/phenoHuntService");
  return { ...actual, createPhenoHunt: createPhenoHuntMock };
});

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import PhenoHuntNew from "@/pages/PhenoHuntNew";
import { defaultEvidenceGoalSelection } from "@/lib/phenoHuntOnboardingViewModel";

const DRAFT_KEY = "verdant:pheno-hunt-draft:u1:grow-1:all";
/** The name the page fills in by itself for the fixture grow "Basement A". */
const DEFAULT_NAME = "Basement A Pheno Hunt";

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/pheno-hunts/new?growId=grow-1"]}>
      <Routes>
        <Route path="/pheno-hunts/new" element={<PhenoHuntNew />} />
        <Route path="/pheno-hunts/:huntId/workspace" element={<div>workspace</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

function nameInput(): HTMLInputElement {
  return screen.getByTestId("ph-name-input") as HTMLInputElement;
}

/** Waits until the grow has loaded and the page has filled in its default name. */
async function waitForDefaultName() {
  await waitFor(() => expect(nameInput().value).toBe(DEFAULT_NAME));
}

function notesInput(): HTMLTextAreaElement {
  return screen.getByTestId("ph-notes-input") as HTMLTextAreaElement;
}

/** A goal the page pre-selects, and a goal it does not. */
const SUGGESTED_GOAL = defaultEvidenceGoalSelection()[0];
const GOAL_TOGGLE = `pheno-evidence-goals-toggle-${SUGGESTED_GOAL}`;

function goalChecked(): boolean {
  return screen.getByTestId(GOAL_TOGGLE).getAttribute("aria-checked") === "true";
}

function storedDraft(): Record<string, unknown> | null {
  const raw = getLocalStorageItemForTest(DRAFT_KEY);
  return raw === null ? null : (JSON.parse(raw) as Record<string, unknown>);
}

/** Lets effects that would (wrongly) store a draft run before asserting on storage. */
async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await waitFor(() => screen.getByTestId("pheno-onboarding-stepper"));
}

describe("PhenoHuntNew resume prompt only for real unsaved setup", () => {
  beforeEach(() => {
    cleanup();
    createPhenoHuntMock.mockClear();
    clearLocalStorageForTest();
  });

  afterEach(() => {
    clearLocalStorageForTest();
  });

  it("stores no draft when the grower opens the page and enters nothing", async () => {
    renderPage();
    await waitForDefaultName();
    await settle();

    expect(getLocalStorageItemForTest(DRAFT_KEY)).toBeNull();
    expect(screen.queryByTestId("ph-draft-restored")).toBeNull();

    // Coming back later must not claim anything was resumed.
    cleanup();
    renderPage();
    await waitForDefaultName();
    await settle();
    expect(screen.queryByTestId("ph-draft-restored")).toBeNull();
    expect(getLocalStorageItemForTest(DRAFT_KEY)).toBeNull();
  });

  it("drops an older stored draft that holds only the auto-filled name", async () => {
    setLocalStorageItemForTest(
      DRAFT_KEY,
      JSON.stringify({
        name: DEFAULT_NAME,
        notes: "",
        selected: [],
        currentStep: "goals",
        goalsReviewed: true,
        setupConfirmed: true,
      }),
    );

    renderPage();
    await waitForDefaultName();
    await waitFor(() => expect(getLocalStorageItemForTest(DRAFT_KEY)).toBeNull());

    expect(screen.queryByTestId("ph-draft-restored")).toBeNull();
    // Nothing of the stale draft's progress is kept: the setup starts on step 1.
    expect(screen.getByTestId("pheno-step-basics")).toBeDefined();
    await settle();
    expect(getLocalStorageItemForTest(DRAFT_KEY)).toBeNull();
  });

  it("still stores and resumes a hunt name the grower typed", async () => {
    renderPage();
    await waitForDefaultName();
    fireEvent.change(nameInput(), { target: { value: "Gelato keeper run" } });
    await waitFor(() => expect(getLocalStorageItemForTest(DRAFT_KEY)).not.toBeNull());

    cleanup();
    renderPage();
    await waitFor(() => screen.getByTestId("ph-draft-restored"));
    expect(nameInput().value).toBe("Gelato keeper run");
    await settle();
    // The resumed draft is real work, so it stays stored and announced.
    expect(screen.getByTestId("ph-draft-restored")).toBeDefined();
    expect(getLocalStorageItemForTest(DRAFT_KEY)).not.toBeNull();
  });

  it("still stores and resumes picked candidates under the auto-filled name", async () => {
    renderPage();
    await waitForDefaultName();
    fireEvent.click(screen.getByTestId("pheno-onboarding-stepper-step-candidates"));
    fireEvent.click(screen.getByTestId("ph-toggle-p1"));
    await waitFor(() => expect(getLocalStorageItemForTest(DRAFT_KEY)).not.toBeNull());

    cleanup();
    renderPage();
    await waitFor(() => screen.getByTestId("ph-draft-restored"));
    await settle();
    expect(screen.getByTestId("ph-draft-restored")).toBeDefined();
    const stored = JSON.parse(getLocalStorageItemForTest(DRAFT_KEY) ?? "{}") as {
      selected?: string[];
    };
    expect(stored.selected).toEqual(["p1"]);
  });

  it("still stores and resumes notes under the auto-filled name", async () => {
    setLocalStorageItemForTest(
      DRAFT_KEY,
      JSON.stringify({
        name: DEFAULT_NAME,
        notes: "Watch the two tall ones",
        selected: [],
        currentStep: "basics",
        goalsReviewed: false,
      }),
    );

    renderPage();
    await waitFor(() => screen.getByTestId("ph-draft-restored"));
    await waitForDefaultName();
    await settle();
    expect(screen.getByTestId("ph-draft-restored")).toBeDefined();
    expect(getLocalStorageItemForTest(DRAFT_KEY)).not.toBeNull();
  });

  it("shows no resume prompt on the next visit after a hunt is created", async () => {
    renderPage();
    await waitForDefaultName();
    fireEvent.click(screen.getByTestId("pheno-onboarding-stepper-step-candidates"));
    fireEvent.click(screen.getByTestId("ph-toggle-p1"));
    fireEvent.click(screen.getByTestId("ph-toggle-p2"));
    fireEvent.click(screen.getByTestId("pheno-onboarding-stepper-step-goals"));
    fireEvent.click(screen.getByTestId("pheno-onboarding-stepper-step-confirmation"));
    fireEvent.click(screen.getByTestId("pheno-setup-confirm-toggle"));
    const save = screen.getByTestId("ph-save-btn") as HTMLButtonElement;
    await waitFor(() => expect(save.disabled).toBe(false));
    fireEvent.click(save);
    await waitFor(() => expect(createPhenoHuntMock).toHaveBeenCalledTimes(1));
    await waitFor(() => screen.getByText("workspace"));
    expect(getLocalStorageItemForTest(DRAFT_KEY)).toBeNull();

    // Second setup visit for the same grow: nothing entered, nothing stored.
    cleanup();
    renderPage();
    await waitForDefaultName();
    await settle();
    expect(screen.queryByTestId("ph-draft-restored")).toBeNull();
    expect(getLocalStorageItemForTest(DRAFT_KEY)).toBeNull();

    // Third visit: the second visit must not have left a draft to "resume".
    cleanup();
    renderPage();
    await waitForDefaultName();
    await settle();
    expect(screen.queryByTestId("ph-draft-restored")).toBeNull();
    expect(getLocalStorageItemForTest(DRAFT_KEY)).toBeNull();
  });

  it("stores nothing again after the grower discards a resumed draft", async () => {
    setLocalStorageItemForTest(
      DRAFT_KEY,
      JSON.stringify({
        name: "Old plan",
        notes: "",
        selected: ["p1"],
        currentStep: "basics",
        goalsReviewed: false,
      }),
    );

    renderPage();
    await waitFor(() => screen.getByTestId("ph-draft-discard"));
    fireEvent.click(screen.getByTestId("ph-draft-discard"));
    await waitForDefaultName();
    await settle();
    expect(screen.queryByTestId("ph-draft-restored")).toBeNull();
    expect(getLocalStorageItemForTest(DRAFT_KEY)).toBeNull();

    cleanup();
    renderPage();
    await waitForDefaultName();
    await settle();
    expect(screen.queryByTestId("ph-draft-restored")).toBeNull();
    expect(getLocalStorageItemForTest(DRAFT_KEY)).toBeNull();
  });

  // Review findings on PR #3258.

  it("removes the stored draft once the grower clears what they entered", async () => {
    renderPage();
    await waitForDefaultName();
    fireEvent.change(notesInput(), { target: { value: "pop 6 seeds" } });
    await waitFor(() => expect(storedDraft()?.notes).toBe("pop 6 seeds"));

    fireEvent.change(notesInput(), { target: { value: "" } });
    await waitFor(() => expect(storedDraft()).toBeNull());

    // A reload must not bring the removed notes back or claim a resume.
    cleanup();
    renderPage();
    await waitForDefaultName();
    await settle();
    expect(screen.queryByTestId("ph-draft-restored")).toBeNull();
    expect(notesInput().value).toBe("");
    expect(storedDraft()).toBeNull();
  });

  it("removes the stored draft when a typed name is changed back to the auto-filled name", async () => {
    renderPage();
    await waitForDefaultName();
    fireEvent.change(nameInput(), { target: { value: "Gelato keeper run" } });
    await waitFor(() => expect(storedDraft()?.name).toBe("Gelato keeper run"));

    fireEvent.change(nameInput(), { target: { value: DEFAULT_NAME } });
    await waitFor(() => expect(storedDraft()).toBeNull());

    cleanup();
    renderPage();
    await waitForDefaultName();
    await settle();
    expect(screen.queryByTestId("ph-draft-restored")).toBeNull();
    expect(storedDraft()).toBeNull();
  });

  it("removes a resumed draft once the grower clears its content", async () => {
    setLocalStorageItemForTest(
      DRAFT_KEY,
      JSON.stringify({
        name: DEFAULT_NAME,
        notes: "Watch the two tall ones",
        selected: [],
        currentStep: "basics",
        goalsReviewed: false,
      }),
    );

    renderPage();
    await waitFor(() => screen.getByTestId("ph-draft-restored"));
    await waitForDefaultName();
    await waitFor(() => expect(notesInput().value).toBe("Watch the two tall ones"));
    await settle();
    expect(storedDraft()?.notes).toBe("Watch the two tall ones");

    fireEvent.change(notesInput(), { target: { value: "" } });
    await waitFor(() => expect(storedDraft()).toBeNull());
    // With nothing left to resume, the "Resumed" line goes away in the same visit.
    await waitFor(() => expect(screen.queryByTestId("ph-draft-restored")).toBeNull());

    cleanup();
    renderPage();
    await waitForDefaultName();
    await settle();
    expect(screen.queryByTestId("ph-draft-restored")).toBeNull();
    expect(notesInput().value).toBe("");
  });

  it("a stored draft with real setup work is still stored and resumed after the page has opened", async () => {
    const saved = JSON.stringify({
      name: "Winter keeper hunt",
      notes: "",
      selected: ["p1"],
      currentStep: "basics",
      goalsReviewed: false,
    });
    setLocalStorageItemForTest(DRAFT_KEY, saved);

    renderPage();
    await waitFor(() => screen.getByTestId("ph-draft-restored"));
    await settle();
    expect(nameInput().value).toBe("Winter keeper hunt");
    expect(storedDraft()?.name).toBe("Winter keeper hunt");
    expect(storedDraft()?.selected).toEqual(["p1"]);
  });

  it("stores and resumes a changed evidence goal selection with nothing else entered", async () => {
    renderPage();
    await waitForDefaultName();
    // The Evidence goals step opens before any candidate is picked.
    fireEvent.click(screen.getByTestId("pheno-onboarding-stepper-step-goals"));
    await waitFor(() => screen.getByTestId("pheno-step-goals"));
    expect(goalChecked()).toBe(true);
    // Looking at the suggested goals is not unsaved work.
    await settle();
    expect(storedDraft()).toBeNull();

    fireEvent.click(screen.getByTestId(GOAL_TOGGLE));
    await waitFor(() => expect(goalChecked()).toBe(false));
    await waitFor(() => expect(storedDraft()).not.toBeNull());
    expect(storedDraft()?.evidenceGoals).not.toContain(SUGGESTED_GOAL);

    // The reload resumes on the Evidence goals step, with the change kept.
    cleanup();
    renderPage();
    await waitFor(() => screen.getByTestId("ph-draft-restored"));
    await waitFor(() => screen.getByTestId("pheno-step-goals"));
    await settle();
    expect(screen.getByTestId("ph-draft-restored")).toBeDefined();
    expect(goalChecked()).toBe(false);
    expect(storedDraft()?.evidenceGoals).not.toContain(SUGGESTED_GOAL);
    fireEvent.click(screen.getByTestId("pheno-onboarding-stepper-step-basics"));
    await waitForDefaultName();
  });

  it("removes the draft when the goal selection is put back to the suggested one", async () => {
    renderPage();
    await waitForDefaultName();
    fireEvent.click(screen.getByTestId("pheno-onboarding-stepper-step-goals"));
    await waitFor(() => screen.getByTestId("pheno-step-goals"));
    fireEvent.click(screen.getByTestId(GOAL_TOGGLE));
    await waitFor(() => expect(storedDraft()).not.toBeNull());

    fireEvent.click(screen.getByTestId(GOAL_TOGGLE));
    await waitFor(() => expect(goalChecked()).toBe(true));
    await waitFor(() => expect(storedDraft()).toBeNull());

    cleanup();
    renderPage();
    await waitForDefaultName();
    await settle();
    expect(screen.queryByTestId("ph-draft-restored")).toBeNull();
  });

  it("keeps an older stored draft that holds only a changed goal selection", async () => {
    const changed = defaultEvidenceGoalSelection().filter((id) => id !== SUGGESTED_GOAL);
    setLocalStorageItemForTest(
      DRAFT_KEY,
      JSON.stringify({
        name: DEFAULT_NAME,
        notes: "",
        selected: [],
        evidenceGoals: changed,
        currentStep: "goals",
        goalsReviewed: true,
      }),
    );

    renderPage();
    await waitFor(() => screen.getByTestId("ph-draft-restored"));
    await waitFor(() => screen.getByTestId("pheno-step-goals"));
    await settle();
    // Still announced and stored once the grow's default name is known.
    expect(screen.getByTestId("ph-draft-restored")).toBeDefined();
    expect(storedDraft()?.evidenceGoals).toEqual(changed);
    expect(goalChecked()).toBe(false);
    fireEvent.click(screen.getByTestId("pheno-onboarding-stepper-step-basics"));
    await waitForDefaultName();
    await settle();
    expect(screen.getByTestId("ph-draft-restored")).toBeDefined();
    expect(storedDraft()?.evidenceGoals).toEqual(changed);
  });

  it("resumes a draft that holds a changed goal selection and a cleared name", async () => {
    const changed = defaultEvidenceGoalSelection().filter((id) => id !== SUGGESTED_GOAL);
    setLocalStorageItemForTest(
      DRAFT_KEY,
      JSON.stringify({
        name: "",
        notes: "",
        selected: [],
        evidenceGoals: changed,
        currentStep: "goals",
        goalsReviewed: true,
      }),
    );

    renderPage();
    await waitFor(() => screen.getByTestId("ph-draft-restored"));
    await waitFor(() => screen.getByTestId("pheno-step-goals"));
    expect(goalChecked()).toBe(false);
    // The empty name is filled with the grow's default once the grow has loaded.
    fireEvent.click(screen.getByTestId("pheno-onboarding-stepper-step-basics"));
    await waitForDefaultName();
    await settle();
    expect(screen.getByTestId("ph-draft-restored")).toBeDefined();
    expect(storedDraft()?.evidenceGoals).toEqual(changed);
  });

  it("keeps an older stored draft whose goal selection was emptied", async () => {
    setLocalStorageItemForTest(
      DRAFT_KEY,
      JSON.stringify({
        name: DEFAULT_NAME,
        notes: "",
        selected: [],
        evidenceGoals: [],
        currentStep: "goals",
        goalsReviewed: true,
      }),
    );

    renderPage();
    await waitFor(() => screen.getByTestId("ph-draft-restored"));
    await waitFor(() => screen.getByTestId("pheno-step-goals"));
    await settle();
    expect(screen.getByTestId("ph-draft-restored")).toBeDefined();
    expect(storedDraft()?.evidenceGoals).toEqual([]);
    expect(goalChecked()).toBe(false);
    fireEvent.click(screen.getByTestId("pheno-onboarding-stepper-step-basics"));
    await waitForDefaultName();
    await settle();
    expect(screen.getByTestId("ph-draft-restored")).toBeDefined();
    expect(storedDraft()?.evidenceGoals).toEqual([]);
  });

  it("still drops an older default-name draft that saved the untouched suggested goals", async () => {
    setLocalStorageItemForTest(
      DRAFT_KEY,
      JSON.stringify({
        name: DEFAULT_NAME,
        notes: "",
        selected: [],
        evidenceGoals: defaultEvidenceGoalSelection(),
        currentStep: "goals",
        goalsReviewed: true,
      }),
    );

    renderPage();
    await waitForDefaultName();
    await waitFor(() => expect(storedDraft()).toBeNull());
    expect(screen.queryByTestId("ph-draft-restored")).toBeNull();
    await settle();
    expect(storedDraft()).toBeNull();
  });
});
