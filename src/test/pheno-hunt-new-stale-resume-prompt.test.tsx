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
});
