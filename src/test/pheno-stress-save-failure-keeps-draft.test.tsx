/**
 * A failed pheno stress save must not list the observation or clear the form.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import PhenoStressTestingSection from "@/components/PhenoStressTestingSection";

async function fillObservedDraft() {
  fireEvent.change(screen.getByTestId("pheno-stress-candidate"), {
    target: { value: "c-1" },
  });
  fireEvent.change(screen.getByTestId("pheno-stress-start"), {
    target: { value: "2026-07-01" },
  });
  fireEvent.change(screen.getByTestId("pheno-stress-end"), {
    target: { value: "2026-07-05" },
  });
  fireEvent.change(screen.getByTestId("pheno-stress-response"), {
    target: { value: "Wilted then recovered." },
  });
}

describe("PhenoStressTestingSection save failure", () => {
  it("does not list the entry or clear the form when persist returns false", async () => {
    const onPersist = vi.fn().mockResolvedValue(false);
    render(
      <PhenoStressTestingSection
        candidates={[{ candidateId: "c-1", candidateLabel: "Cand 1" }]}
        onPersist={onPersist}
      />,
    );
    await fillObservedDraft();
    fireEvent.click(screen.getByTestId("pheno-stress-record"));

    await waitFor(() => expect(onPersist).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId("pheno-stress-entries")).toBeNull();
    expect(screen.queryByTestId("pheno-stress-saved")).toBeNull();
    expect((screen.getByTestId("pheno-stress-response") as HTMLTextAreaElement).value).toBe(
      "Wilted then recovered.",
    );
    expect(screen.getByRole("alert")).toBeTruthy();
  });

  it("lists the entry and clears the form only after a confirmed successful save", async () => {
    const onPersist = vi.fn().mockResolvedValue(true);
    render(
      <PhenoStressTestingSection
        candidates={[{ candidateId: "c-1", candidateLabel: "Cand 1" }]}
        onPersist={onPersist}
      />,
    );
    await fillObservedDraft();
    fireEvent.click(screen.getByTestId("pheno-stress-record"));

    await waitFor(() => expect(screen.getByTestId("pheno-stress-entry-0")).toBeTruthy());
    expect((screen.getByTestId("pheno-stress-response") as HTMLTextAreaElement).value).toBe("");
  });
});
