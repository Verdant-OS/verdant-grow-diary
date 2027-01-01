import { describe, expect, it } from "vitest";
import { REDACTED, scrubEvent } from "@/lib/errorReportingRules";

// Regression: on 2026-12-30 05:29 UTC the sign-in page showed the error screen
// seconds after a new build went out. Every report read "TypeError: [redacted]", so a
// page file that failed to load could not be told apart from a coding mistake.

const PRIVATE = "grower@example.com";
const CHUNK_URL = "https://verdantgrowdiary.com/assets/Dashboard-AbCd1234.js";

function screenEvent(value: unknown, source = "react_error_boundary") {
  return {
    tags: { source, route: "/auth", handled: "false" } as Record<string, string>,
    exception: { values: [{ type: "TypeError", value }] },
  };
}

describe("error_kind on error-screen reports", () => {
  it.each([
    [`Failed to fetch dynamically imported module: ${CHUNK_URL}`, "chunk_load"],
    [`error loading dynamically imported module: ${CHUNK_URL}`, "chunk_load"],
    ["Importing a module script failed.", "chunk_load"],
    [`Cannot read properties of null (reading '${PRIVATE}')`, "nullish_read"],
    [`Cannot read properties of undefined (reading '${PRIVATE}')`, "nullish_read"],
    [`null is not an object (evaluating '${PRIVATE}')`, "nullish_read"],
    [`can't access property "${PRIVATE}", e is null`, "nullish_read"],
    [`${PRIVATE} is not a function`, "other"],
    [`${PRIVATE}: Failed to fetch dynamically imported module`, "other"],
    [REDACTED, "other"],
    ["", "other"],
    [undefined, "other"],
    [null, "other"],
    [{ note: PRIVATE }, "other"],
  ])("names %j without keeping its text", (message, kind) => {
    const event = screenEvent(message);
    const result = scrubEvent(event);
    expect(result.tags).toEqual({
      source: "react_error_boundary",
      route: "/auth",
      handled: "false",
      error_kind: kind,
    });
    expect(result.exception.values[0]?.value).toBe(REDACTED);
    const sent = JSON.stringify(result);
    expect(sent).not.toContain(PRIVATE);
    expect(sent).not.toContain("Dashboard-AbCd1234");
    expect(event.tags.error_kind).toBeUndefined();
  });

  it("covers the route error screen and reads the outer error, not its cause", () => {
    const event = screenEvent("Importing a module script failed.", "route_error_component");
    event.exception.values.unshift({ type: "Error", value: "Cannot read properties of null" });
    expect(scrubEvent(event).tags.error_kind).toBe("chunk_load");
  });

  it("stays safe when the exception is missing or malformed", () => {
    const tags = { source: "react_error_boundary" };
    for (const exception of [undefined, null, {}, { values: null }, { values: [] }]) {
      expect(scrubEvent({ tags, exception }).tags).toEqual({ ...tags, error_kind: "other" });
    }
  });

  it("ignores a caller-supplied kind and leaves other reports unchanged", () => {
    expect(
      scrubEvent({ tags: { source: "grows_list", error_kind: PRIVATE }, exception: {} }).tags,
    ).toEqual({ source: "grows_list" });
    expect(
      scrubEvent({ tags: { source: "react_error_boundary", error_kind: PRIVATE } }).tags,
    ).toEqual({ source: "react_error_boundary", error_kind: "other" });
  });
});
