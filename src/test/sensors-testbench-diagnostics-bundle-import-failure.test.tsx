/**
 * A rejected dynamic import('jszip') must surface the existing bundle
 * error and leave the rest of the panel usable.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import SensorsTestbenchPanel from "@/components/SensorsTestbenchPanel";
import { Toaster } from "@/components/ui/toaster";

vi.mock("jszip", () => {
  throw new Error("jszip chunk failed to load");
});

vi.mock("@/integrations/supabase/client", () => {
  const builder = {
    select() {
      return builder;
    },
    eq() {
      return builder;
    },
    order() {
      return builder;
    },
    limit() {
      return builder;
    },
    then(resolve: (value: unknown) => void) {
      resolve({ data: [], count: 0, error: null });
    },
  };
  return { supabase: { from: () => builder } };
});

describe("Sensors diagnostics ZIP import failure", () => {
  it("shows a visible error and still downloads the JSON export", async () => {
    const blobs: BlobPart[][] = [];
    const origBlob = globalThis.Blob;
    class CapturingBlob extends Blob {
      readonly parts: BlobPart[];
      constructor(parts?: BlobPart[], options?: BlobPropertyBag) {
        super(parts, options);
        this.parts = parts ? Array.from(parts) : [];
      }
    }
    globalThis.Blob = CapturingBlob as typeof Blob;
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn((blob: Blob) => {
      blobs.push((blob as CapturingBlob).parts);
      return `blob:json-${blobs.length}`;
    }) as typeof URL.createObjectURL;
    URL.revokeObjectURL = vi.fn() as typeof URL.revokeObjectURL;
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    try {
      render(
        <>
          <SensorsTestbenchPanel
            tentId="11111111-2222-4333-8444-555555555555"
            tentName="Fixture tent"
          />
          <Toaster />
        </>,
      );

      const bundle = await screen.findByTestId("sensors-diag-download-bundle");
      expect(bundle).toBeEnabled();
      fireEvent.click(bundle);

      expect(
        await screen.findByText("Bundle download unavailable — copy individual exports instead."),
      ).toBeTruthy();
      expect(screen.getByTestId("sensors-testbench-panel")).toBeTruthy();
      expect(bundle).toBeEnabled();

      fireEvent.click(screen.getByTestId("sensors-diag-download-json"));
      await waitFor(() => expect(blobs).toHaveLength(1));
      expect(clickSpy).toHaveBeenCalledTimes(1);
      const json = JSON.parse(String(blobs[0][0]));
      expect(json.tent_id).toBe("11111111-2222-4333-8444-555555555555");
    } finally {
      globalThis.Blob = origBlob;
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
      clickSpy.mockRestore();
    }
  });
});
