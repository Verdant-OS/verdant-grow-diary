/**
 * Diagnostics bundle download uses a real JSZip archive built from the
 * panel's fixture sensor reads. The archive is read back and parsed.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import JSZip from "jszip";
import SensorsTestbenchPanel from "@/components/SensorsTestbenchPanel";
import { Toaster } from "@/components/ui/toaster";

const TENT_ID = "11111111-2222-4333-8444-555555555555";
const CAPTURED_AT = "2026-12-01T15:04:05.000Z";

const FIXTURE_READS = [
  {
    source: "manual",
    captured_at: CAPTURED_AT,
    created_at: CAPTURED_AT,
    raw_payload: { temperature_c: 24.5, humidity_pct: 55 },
  },
];

vi.mock("@/integrations/supabase/client", () => {
  let call = 0;
  return {
    supabase: {
      from: () => {
        call += 1;
        const kind = ((call - 1) % 3) + 1;
        const data = kind === 1 ? FIXTURE_READS : [];
        const count = kind === 2 ? 1 : null;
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
            resolve({ data, count, error: null });
          },
        };
        return builder;
      },
    },
  };
});

class CapturingBlob extends Blob {
  readonly parts: BlobPart[];
  constructor(parts?: BlobPart[], options?: BlobPropertyBag) {
    super(parts, options);
    this.parts = parts ? Array.from(parts) : [];
  }
}

function installDownloadCapture() {
  const blobs: CapturingBlob[] = [];
  const origBlob = globalThis.Blob;
  globalThis.Blob = CapturingBlob as typeof Blob;
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;
  URL.createObjectURL = vi.fn((blob: Blob) => {
    blobs.push(blob as CapturingBlob);
    return `blob:bundle-${blobs.length}`;
  }) as typeof URL.createObjectURL;
  URL.revokeObjectURL = vi.fn() as typeof URL.revokeObjectURL;
  const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  return {
    blobs,
    clickSpy,
    restore() {
      globalThis.Blob = origBlob;
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
      clickSpy.mockRestore();
    },
  };
}

function renderPanel() {
  return render(
    <>
      <SensorsTestbenchPanel tentId={TENT_ID} tentName="Fixture tent" />
      <Toaster />
    </>,
  );
}

describe("Sensors diagnostics ZIP export", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("downloads one ZIP with diagnostics.json, diagnostics.txt, and history.json from fixture reads", async () => {
    const capture = installDownloadCapture();
    try {
      renderPanel();
      const button = await screen.findByTestId("sensors-diag-download-bundle");
      expect(button).toBeEnabled();
      await waitFor(() =>
        expect(screen.getByTestId("sensors-testbench-ingest-count").textContent).toContain(
          "1 ingest",
        ),
      );
      fireEvent.click(button);

      await waitFor(() => expect(capture.blobs).toHaveLength(1));
      expect(capture.clickSpy).toHaveBeenCalledTimes(1);
      const archive = await JSZip.loadAsync(capture.blobs[0].parts[0] as ArrayBuffer);
      const names = Object.keys(archive.files).sort();
      expect(names).toEqual(["diagnostics.json", "diagnostics.txt", "history.json"]);

      const diagnostics = JSON.parse(await archive.file("diagnostics.json")!.async("string"));
      const history = JSON.parse(await archive.file("history.json")!.async("string"));
      const text = await archive.file("diagnostics.txt")!.async("string");

      expect(diagnostics.tent_id).toBe(TENT_ID);
      expect(diagnostics.tent_name).toBe("Fixture tent");
      expect(text).toContain(TENT_ID);
      expect(history.tent_id).toBe(TENT_ID);
      expect(Array.isArray(history.items)).toBe(true);
    } finally {
      capture.restore();
    }
  });

  it("ignores a second Export tap while the archive is still being built", async () => {
    const capture = installDownloadCapture();
    const original = JSZip.prototype.generateAsync;
    let release: () => void = () => {};
    let started = 0;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    JSZip.prototype.generateAsync = function (this: JSZip, options) {
      started += 1;
      return gate.then(() => original.call(this, options));
    } as typeof JSZip.prototype.generateAsync;

    try {
      renderPanel();
      const button = await screen.findByTestId("sensors-diag-download-bundle");
      fireEvent.click(button);
      fireEvent.click(button);

      await waitFor(() => expect(started).toBe(1));
      expect(capture.blobs).toHaveLength(0);

      release();
      await waitFor(() => expect(capture.blobs).toHaveLength(1));
      expect(capture.clickSpy).toHaveBeenCalledTimes(1);
    } finally {
      JSZip.prototype.generateAsync = original;
      capture.restore();
    }
  });
});
