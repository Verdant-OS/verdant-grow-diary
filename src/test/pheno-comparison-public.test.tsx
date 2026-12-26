/**
 * pheno-comparison-public.test.tsx
 * /pheno-comparison stays public, fixture-only, and demo-labeled — the Pro
 * gate must not affect this surface.
 */
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import PhenoComparison from "@/pages/PhenoComparison";

describe("/pheno-comparison public preview", () => {
  it("renders a crawlable link to the selectable examples before hydration", () => {
    const html = renderToStaticMarkup(<PhenoComparison />);
    const page = new DOMParser().parseFromString(html, "text/html");
    const links = page.querySelectorAll('a[href="/pheno-expression-showcase"]');
    expect(links).toHaveLength(1);
    expect(links[0]?.textContent).toMatch(/compare .*example phenotypes/i);
    expect(links[0]?.getAttribute("rel") ?? "").not.toMatch(/nofollow/i);
  });

  it("renders without an authenticated session (no gate)", () => {
    render(
      <MemoryRouter>
        <PhenoComparison />
      </MemoryRouter>,
    );
    // Sanity: the page mounts (any pheno-comparison presenter element or
    // heading is enough — we only need to prove the gate did not intercept).
    // The upgrade-gate root would set data-testid="pheno-tracker-upgrade-gate".
    expect(screen.queryByTestId("pheno-tracker-upgrade-gate")).toBeNull();
  });
});
