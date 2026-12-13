import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Pins the /pricing strings that live in the page, not in pricing constants.
// Reverting only Pricing.tsx must fail here. Display copy only.

const page = readFileSync(resolve(__dirname, "../pages/Pricing.tsx"), "utf8");

describe("Pricing page AI Plant Check display copy", () => {
  it("pins the compare label, JSON-LD, top-up heading, pack paragraph, and pack card", () => {
    expect(page).toContain('label: "AI Plant Check credits"');
    expect(page).toContain(
      "Multi-tent grow memory, 100 AI Plant Check credits/month, advanced exports, and full sensor snapshot history.",
    );
    expect(page).toContain("Top up AI Plant Check credits");
    expect(page).toContain(
      "Out of monthly credits? Buy a one-time pack. Pack credits are used only inside Verdant,",
    );
    expect(page).toContain(">AI Plant Check credits</p>");
    expect(page).not.toContain("AI Doctor");
    expect(page).not.toMatch(/never expire/i);
  });
});
