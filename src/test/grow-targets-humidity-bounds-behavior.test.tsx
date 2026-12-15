/**
 * GrowTargetsEditor — humidity outside 0–100 % cannot be saved from the dialog.
 * Loads an impossible stored row, shows it as stored, blocks Save, and saves
 * only after the grower enters a valid range. No stored row is rewritten on load.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const upsert = vi.fn(async () => ({ error: null }));
let storedRow: Record<string, unknown> | null = null;
let loads = 0;

vi.mock("@/integrations/supabase/client", () => {
  const chain: Record<string, unknown> = {};
  chain.select = () => chain;
  chain.eq = () => chain;
  chain.maybeSingle = async () => {
    loads += 1;
    return { data: storedRow, error: null };
  };
  chain.upsert = (...args: unknown[]) => upsert(...(args as []));
  return { supabase: { from: () => chain } };
});

// A stable user object, as the real store provides; a new object each render
// would re-run the editor's load effect on every keystroke.
const AUTH = { user: { id: "user-1" } };
vi.mock("@/store/auth", () => ({
  useAuth: () => AUTH,
}));

const toast = vi.fn();
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

vi.mock("@/hooks/useTemperatureUnitPreference", () => ({
  useTemperatureUnitPreference: () => "celsius",
}));

import GrowTargetsEditor from "@/components/GrowTargetsEditor";

/** Render and wait until the stored row has loaded and the fields are back. */
async function renderEditor() {
  render(<GrowTargetsEditor open onOpenChange={() => {}} growId="grow-1" growName="QA" />);
  await waitFor(() => {
    expect(loads).toBeGreaterThan(0);
    expect(screen.queryByText("Loading…")).toBeNull();
  });
}

describe("GrowTargetsEditor humidity bounds", () => {
  beforeEach(() => {
    upsert.mockClear();
    toast.mockClear();
    storedRow = null;
    loads = 0;
  });

  it("shows an impossible stored range as stored and blocks Save", async () => {
    storedRow = { grow_id: "grow-1", rh_min: -5, rh_max: 1e20 };
    await renderEditor();
    const min = screen.getByLabelText("Humidity min") as HTMLInputElement;
    expect(min.value).toBe("-5");
    expect(screen.getByText("Humidity min must be between 0 and 100%")).toBeTruthy();
    const save = screen.getByRole("button", { name: "Save targets" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    expect(upsert).not.toHaveBeenCalled();
  });

  it("blocks a typed max above 100 %", async () => {
    await renderEditor();
    const max = screen.getByLabelText("Humidity max");
    fireEvent.change(max, { target: { value: "99999999999999999999" } });
    expect(screen.getByText("Humidity max must be between 0 and 100%")).toBeTruthy();
    const save = screen.getByRole("button", { name: "Save targets" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
  });

  it("saves once the grower enters a valid range", async () => {
    storedRow = { grow_id: "grow-1", rh_min: -5, rh_max: 1e20 };
    await renderEditor();
    fireEvent.change(screen.getByLabelText("Humidity min"), { target: { value: "45" } });
    fireEvent.change(screen.getByLabelText("Humidity max"), { target: { value: "65" } });
    const save = screen.getByRole("button", { name: "Save targets" }) as HTMLButtonElement;
    expect(save.disabled).toBe(false);
    fireEvent.click(save);
    await waitFor(() => expect(upsert).toHaveBeenCalledTimes(1));
    const payload = (upsert.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
    expect(payload.rh_min).toBe(45);
    expect(payload.rh_max).toBe(65);
  });

  it("allows the 0 and 100 edges", async () => {
    await renderEditor();
    fireEvent.change(screen.getByLabelText("Humidity min"), { target: { value: "0" } });
    fireEvent.change(screen.getByLabelText("Humidity max"), { target: { value: "100" } });
    const save = screen.getByRole("button", { name: "Save targets" }) as HTMLButtonElement;
    expect(save.disabled).toBe(false);
  });
});
