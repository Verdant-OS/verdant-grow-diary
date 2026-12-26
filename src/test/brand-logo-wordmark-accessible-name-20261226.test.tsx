/**
 * BrandLogo wordmark stays the accessible name below 380px.
 * The locked brand-logo pin still requires the compact class sequence, so this
 * mounts the real logo inside a link that has no aria-label.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import BrandLogo from "@/components/BrandLogo";
import { Link, MemoryRouter } from "@/lib/react-router-compat";

afterEach(() => {
  cleanup();
});

describe("BrandLogo wordmark accessible name", () => {
  it("names an unlabeled home link once, with a decorative image and a wordmark that is not removed from the tree", () => {
    render(
      <MemoryRouter>
        <Link to="/">
          <BrandLogo size="md" showText />
        </Link>
      </MemoryRouter>,
    );

    const links = screen.getAllByRole("link", { name: "Verdant Grow Diary" });
    expect(links).toHaveLength(1);
    expect(links[0]).not.toHaveAttribute("aria-label");

    const image = links[0].querySelector("img");
    expect(image).toHaveAttribute("alt", "");

    const wordmark = screen.getByText("Verdant Grow Diary");
    expect(wordmark.className).toMatch(/\bsr-only\b/);
    expect(wordmark.className).toMatch(/min-\[380px\]:not-sr-only/);
    expect(wordmark.className).toMatch(/max-\[380px\]:!inline/);
    expect(wordmark.className).not.toMatch(/max-\[379px\]:!inline/);
    expect(wordmark.className).toMatch(/hidden\s+min-\[380px\]:inline\s+whitespace-nowrap/);
    expect(wordmark).not.toHaveAttribute("hidden");
    expect(wordmark).not.toHaveAttribute("aria-hidden");
  });
});
