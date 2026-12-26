import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes } from "@/lib/react-router-compat";
import CultivarsIndex from "@/pages/CultivarsIndex";
import GuidesIndex from "@/pages/GuidesIndex";

afterEach(cleanup);

describe("Guides directory links", () => {
  it("includes one direct cultivar link and keeps the glossary in the initial markup", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/guides"]}>
        <GuidesIndex />
      </MemoryRouter>,
    );
    const page = new DOMParser().parseFromString(html, "text/html");
    const links = page.querySelectorAll('main a[href="/cultivars"]');
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("rel")?.split(/\s+/) ?? []).not.toContain("nofollow");
    expect(page.querySelector('main a[href="/glossary"]')).not.toBeNull();
  });

  it("opens the unfiltered library for a signed-out reader", async () => {
    const user = userEvent.setup();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/guides"]}>
          <Routes>
            <Route path="/guides" element={<GuidesIndex />} />
            <Route path="/cultivars" element={<CultivarsIndex />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const link = screen.getByRole("link", { name: "cultivar profiles" });
    expect(link).toBeVisible();
    expect(link).toHaveAttribute("href", "/cultivars");
    await user.click(link);
    expect(screen.getByRole("search", { name: "Filter cultivar guides" })).toBeInTheDocument();
    expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://verdantgrowdiary.com/cultivars",
    );
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      "content",
      "index, follow",
    );
  });
});
