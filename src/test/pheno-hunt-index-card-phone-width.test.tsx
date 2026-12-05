/**
 * #3178: Pheno Hunt list cards measured 422px in a 393px phone viewport
 * (FA-20261204-P2, build 4f576bfd). The index grid had no template, so the
 * column grew to the summary line. These checks pin the shrink track. They
 * do not hide overflow.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import PhenoHuntsIndex from "@/pages/PhenoHuntsIndex";
import { PhenoHuntIndexCardLayout } from "@/lib/phenoHuntIndexCardLayout";
import type { PhenoHuntListItem } from "@/lib/phenoHuntCandidatesService";

const mockList = vi.fn();
vi.mock("@/lib/phenoHuntCandidatesService", () => ({
  listPhenoHuntsForOwner: () => mockList(),
}));
vi.mock("@/lib/phenoKeepersService", () => ({
  listKeeperStabilityForOwner: async () => [],
  countKeepersForOwner: async () => 0,
}));

const HUNT: PhenoHuntListItem = {
  id: "hunt-phone",
  name: "Skunk Gas Run",
  createdAt: "2026-12-04T04:00:00.000Z",
  setupCompletedAt: null,
  candidateCount: 12,
};

beforeEach(() => {
  mockList.mockResolvedValue([HUNT]);
});
afterEach(() => vi.clearAllMocks());

describe("Pheno Hunt index cards fit a phone (#3178)", () => {
  it("uses a minmax(0, 1fr) track and lets the summary wrap", () => {
    expect(PhenoHuntIndexCardLayout.listGridClass()).toContain("grid-cols-1");
    expect(PhenoHuntIndexCardLayout.listGridClass()).not.toMatch(/min-w-\[|w-\[/);
    expect(PhenoHuntIndexCardLayout.cardLinkClass()).toContain("min-w-0");
    expect(PhenoHuntIndexCardLayout.cardLinkClass()).not.toContain("overflow-hidden");
    expect(PhenoHuntIndexCardLayout.summaryClass()).toContain("break-words");
    expect(PhenoHuntIndexCardLayout.listGridClass()).not.toContain("overflow-hidden");
  });

  it("renders the hunt list with those classes", async () => {
    render(
      <MemoryRouter>
        <PhenoHuntsIndex />
      </MemoryRouter>,
    );
    const list = await screen.findByTestId("pheno-hunts-index-list");
    expect(list.className).toBe(PhenoHuntIndexCardLayout.listGridClass());
    expect(list.className).toContain("grid-cols-1");
    expect(list.className).not.toContain("overflow-hidden");
    const card = screen.getByTestId("pheno-hunts-index-item-hunt-phone");
    expect(card.className).toBe(PhenoHuntIndexCardLayout.cardLinkClass());
    expect(card.className).toContain("min-w-0");
    const summary = card.querySelector("p");
    expect(summary?.className).toBe(PhenoHuntIndexCardLayout.summaryClass());
    expect(summary?.textContent).toMatch(/active candidates/);
    expect(summary?.textContent).toMatch(/setup in progress/);
  });
});
