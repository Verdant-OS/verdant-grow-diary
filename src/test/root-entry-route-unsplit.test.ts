import { expect, it } from "vitest";
import RootEntry from "@/components/RootEntry";
import { Route } from "@/routes/index";

it("keeps the homepage route unsplit so hydration can await RootEntry.preload", () => {
  // The router awaits route.options.component.preload. Default code splitting
  // wraps component in a generated lazy loader, which hides that preload.
  expect(Route.options.codeSplitGroupings).toEqual([]);
  expect(Route.options.component).toBe(RootEntry);
  expect(typeof RootEntry.preload).toBe("function");
});
