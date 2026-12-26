import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import { buildGuideQuickLogStarterHref } from "@/lib/quickLogStarterLinks";
import type { StaticRouteHead } from "@/lib/build/staticRouteHead";
import { Route } from "@/routes/quick-log";
import { clearLocalStorageForTest } from "./helpers/localStorageTestHelper";

vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: null, loading: false }) }));

afterEach(() => {
  cleanup();
  clearLocalStorageForTest();
});

function faqScripts() {
  return [...document.head.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]')]
    .filter((script) => JSON.parse(script.text)["@type"] === "FAQPage");
}

describe("public Quick Log route FAQ ownership", () => {
  it.each(["/quick-log", buildGuideQuickLogStarterHref("grow-log-app-vs-grow-journal")])(
    "retains just the route FAQ across mounts at %s",
    (url) => {
      const Page = Route.options.component;
      if (!Page) throw new Error("Missing Quick Log route component");
      // This route's head is synchronous and independent of router context.
      const getHead = Route.options.head as (() => StaticRouteHead) | undefined;
      if (!getHead) throw new Error("Missing Quick Log route head");
      const head = getHead();
      const target = "https://verdantgrowdiary.com/quick-log";
      expect(head.links).toContainEqual({ rel: "canonical", href: target });
      expect(head.meta).toContainEqual({ name: "robots", content: "index, follow" });
      const nodes = head.scripts.map(({ type, children }) => {
        const script = document.createElement("script");
        script.type = type;
        script.text = children;
        document.head.appendChild(script);
        return script;
      });
      try {
        const [original] = faqScripts();
        expect(original).toBeDefined();
        expect(faqScripts()).toHaveLength(1);
        const faq = JSON.parse(original.text);
        expect(faq.url).toBe(target);
        for (let i = 0; i < 2; i++) {
          const view = render(
            <MemoryRouter initialEntries={[url]}>
              <Page />
            </MemoryRouter>,
          );
          expect(faqScripts()).toHaveLength(1);
          expect(faqScripts()[0]).toBe(original);
          const visible = view.getByTestId("starter-faq");
          expect([...visible.querySelectorAll("dt")].map((n) => n.textContent)).toEqual(
            faq.mainEntity.map((q: { name: string }) => q.name),
          );
          expect([...visible.querySelectorAll("dd")].map((n) => n.textContent)).toEqual(
            faq.mainEntity.map((q: { acceptedAnswer: { text: string } }) => q.acceptedAnswer.text),
          );
          expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute(
            "href",
            faq.url,
          );
          expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
          expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
            "content",
            "index, follow",
          );
          view.unmount();
          expect(faqScripts()[0]).toBe(original);
        }
      } finally {
        nodes.forEach((node) => node.remove());
      }
    },
  );
});
