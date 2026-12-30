/**
 * A failed grow-targets load must not present a blank editable form with Save
 * enabled. Saving then would overwrite the stored targets.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const upsert = vi.fn(async () => ({ error: null }));
let loadError: { message: string } | null = { message: "targets unavailable" };
let storedRow: Record<string, unknown> | null = {
  grow_id: "grow-1",
  temp_min: 20,
  temp_max: 28,
};
let loads = 0;

vi.mock("@/integrations/supabase/client", () => {
  const chain: Record<string, unknown> = {};
  chain.select = () => chain;
  chain.eq = () => chain;
  chain.maybeSingle = async () => {
    loads += 1;
    if (loadError) return { data: null, error: loadError };
    return { data: storedRow, error: null };
  };
  chain.upsert = (...args: unknown[]) => upsert(...(args as []));
  return { supabase: { from: () => chain } };
});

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

async function renderEditor() {
  render(<GrowTargetsEditor open onOpenChange={() => {}} growId="grow-1" growName="QA" />);
  await waitFor(() => {
    expect(loads).toBeGreaterThan(0);
    expect(screen.queryByText("Loading…")).toBeNull();
  });
}

beforeEach(() => {
  upsert.mockClear();
  toast.mockClear();
  loadError = { message: "targets unavailable" };
  storedRow = { grow_id: "grow-1", temp_min: 20, temp_max: 28 };
  loads = 0;
});

describe("GrowTargetsEditor load error", () => {
  it("shows the load error, offers retry, and disables Save so blank fields cannot overwrite targets", async () => {
    await renderEditor();

    expect(screen.getByRole("alert")).toHaveTextContent(/could not load targets/i);
    expect(screen.getByRole("button", { name: /retry/i })).toBeTruthy();

    const save = screen.getByRole("button", { name: "Save targets" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);

    fireEvent.click(save);
    expect(upsert).not.toHaveBeenCalled();
  });

  it("loads the stored targets after retry and then allows Save", async () => {
    await renderEditor();
    expect(
      (screen.getByRole("button", { name: "Save targets" }) as HTMLButtonElement).disabled,
    ).toBe(true);

    loadError = null;
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(screen.queryByText("Loading…")).toBeNull();
      expect((screen.getByLabelText("Temperature min") as HTMLInputElement).value).toBe("20");
    });
    expect(
      (screen.getByRole("button", { name: "Save targets" }) as HTMLButtonElement).disabled,
    ).toBe(false);
  });
});
