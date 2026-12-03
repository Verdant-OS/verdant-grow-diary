/**
 * Dec 3 new-grower walk (build 958d0a55, phone and desktop): the Dashboard's
 * Field Notebook card told growers "Photo reload across a refresh is
 * unproven. A chosen photo stays in this session only." Photos saved through
 * Quick Log read back after a refresh and in a new tab, and the notebook has
 * no photo picker at all, so the line was untrue and pointed at nothing.
 * It came in with 995bbf3 (Nov 11) as a caveat for a dropped notebook photo
 * restore. The card must not show it, before or after a save.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { type ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FieldNotebook from "@/components/FieldNotebook";
import { clearNotebookSession } from "@/lib/fieldNotebookSession";

const tent = {
  id: "flower",
  name: "Flower Tent 2",
  weekLabel: "Week 3",
  ageLabel: "Age: 22 days",
  startedLabel: "Jan 8, 2025",
};

function renderNotebook(onSave: unknown) {
  return render(
    <FieldNotebook
      tents={[tent]}
      readingsByTent={{}}
      onSave={onSave as ComponentProps<typeof FieldNotebook>["onSave"]}
      onFindEntry={vi.fn() as ComponentProps<typeof FieldNotebook>["onFindEntry"]}
    />,
  );
}

function expectNoPhotoCaveat() {
  expect(screen.queryByTestId("field-notebook-photo-note")).toBeNull();
  expect(screen.queryByText(/Photo reload across a refresh/i)).toBeNull();
  expect(screen.queryByText(/stays in this session only/i)).toBeNull();
}

describe("Field Notebook card has no stale photo caveat", () => {
  beforeEach(() => clearNotebookSession());

  it("does not show the photo reload caveat on first render", () => {
    renderNotebook(vi.fn());
    expect(screen.getByPlaceholderText("Add what you observed.")).toBeInTheDocument();
    expectNoPhotoCaveat();
  });

  it("does not show the photo reload caveat after a confirmed save", async () => {
    const note = "Leaves praying at lights on";
    const onSave = vi.fn().mockResolvedValue({
      transport: {
        kind: "acknowledged",
        entry: {
          growEventId: "11111111-1111-4111-8111-111111111111",
          tentId: "flower",
          tentName: "Flower Tent 2",
          note,
          occurredAt: "2025-01-08T15:24:00.000Z",
        },
      },
      reflection: {
        timelineHasEntry: true,
        countIncludesEntry: true,
        lastActivityIncludesEntry: true,
      },
    });
    renderNotebook(onSave);
    fireEvent.change(screen.getByPlaceholderText("Add what you observed."), {
      target: { value: note },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save to Flower Tent 2" }));
    // Wait for the rendered saved status, not just the callback: the card
    // settles its draft only after the save response resolves.
    await waitFor(() =>
      expect(screen.getByTestId("field-notebook-status")).toHaveTextContent(
        /Saved to Flower Tent 2/,
      ),
    );
    expect(onSave).toHaveBeenCalledTimes(1);
    expectNoPhotoCaveat();
  });
});
