/**
 * The hardware page and Terms section 10 say plainly that Verdant does not control
 * equipment, and each integration card says how far that path really is.
 *
 * "without explicit approval", "by default", "full" and "silent" all leave room for control
 * that is approved, switched on, partial or announced. Verdant has no device control, so
 * none of those qualifiers belongs next to the promise.
 *
 * The copy lives inline in the page modules, so this reads those sources with comments
 * removed and JSX line wraps joined, like mqtt-subscribe-claim-absence.test.ts.
 *
 * When a path is proven on a real device, or a missing one ships, change its card and its
 * row in PATH_STATUS together.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

function readPageCopy(name: string): string {
  return readFileSync(resolve(__dirname, "..", "pages", name), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/"\s*\+\s*"/g, "") // "Home " + "Assistant" is split in source
    .replace(/\s+/g, " ");
}

const HARDWARE = readPageCopy("HardwareIntegrations.tsx");
const TERMS = readPageCopy("TermsOfService.tsx");

const PATHS = HARDWARE.slice(HARDWARE.indexOf("const INTEGRATION_PATHS = ["));

function cardBody(title: string): string {
  const match = PATHS.match(new RegExp(`title: "${title}", body: "([^"]*)"`));
  if (!match) throw new Error(`No integration card titled "${title}"`);
  return match[1];
}

/** Each card opens with its real status, so a grower sees it before the description. */
const PATH_STATUS: ReadonlyArray<readonly [title: string, opening: string]> = [
  ["Open API", "Not available yet."],
  ["Webhooks", "Needs your own setup."],
  ["CSV import / export", "Works today."],
  ["MQTT", "Needs your own setup."],
  ["Home Assistant", "No ready-made integration yet."],
  ["Raspberry Pi bridge", "Not a ready-made product."],
  ["Manual fallback", "Works today."],
];

describe("Hardware page device-control wording", () => {
  it("says plainly, in each place that makes the promise, that Verdant does not control equipment", () => {
    expect(HARDWARE).toContain("Verdant does not control equipment. Grower stays in control.");
    expect(HARDWARE).toContain("Verdant never writes to your equipment.");
    expect(HARDWARE).toContain("No blind automation. No device control. The grower stays");
    expect(HARDWARE).toContain("None of them controls equipment.");
    expect(HARDWARE).toContain("never control their equipment.");
    expect(cardBody("MQTT")).toContain("sends nothing back to your equipment.");
  });

  it("never implies that control could be approved, switched on or partial", () => {
    expect(HARDWARE).not.toMatch(
      /explicit approval|by default|full device control|silent device control|does not require write access/i,
    );
  });
});

describe("Hardware page integration paths", () => {
  it.each(PATH_STATUS)("%s opens with its real status", (title, opening) => {
    expect(cardBody(title).startsWith(opening)).toBe(true);
  });

  it("covers every card on the page", () => {
    expect([...PATHS.matchAll(/title: "([^"]+)"/g)].map((m) => m[1])).toEqual(
      PATH_STATUS.map(([title]) => title),
    );
  });

  it.each(["Webhooks", "Home Assistant", "Raspberry Pi bridge"])(
    "%s says it is not yet confirmed live",
    (title) => {
      expect(cardBody(title)).toMatch(/not yet confirmed live/i);
    },
  );

  it("does not offer a partner API or camera streaming", () => {
    expect(cardBody("Open API")).toContain("There is no partner API today.");
    expect(cardBody("Raspberry Pi bridge")).toContain("It does not take camera images.");
    expect(HARDWARE).not.toMatch(/enterprise-grade|documented read API|streams local sensor/i);
  });
});

describe("Terms section 10 device-control wording", () => {
  const section10 = TERMS.slice(TERMS.indexOf("<h2>10. "), TERMS.indexOf("<h2>11. "));

  it("matches section 3: Verdant does not control connected hardware", () => {
    expect(section10).toContain(
      "Verdant does not control lights, fans, irrigation or any other connected hardware.",
    );
  });

  it("does not suggest a device action could run with approval", () => {
    expect(section10).not.toMatch(/explicit approval|device actions/i);
  });
});
