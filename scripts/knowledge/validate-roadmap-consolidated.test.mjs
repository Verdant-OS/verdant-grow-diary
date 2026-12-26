import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  collectCurrentRegistryPaths,
  collectPostV1PublicRouteCohortPaths,
  validateRoadmap,
} from "./validate-roadmap.mjs";

// A "consolidated" route was a live guide that now permanently redirects into another
// published guide. The record keeps every field it had while live, so nothing in the
// immutable v1 baseline is rewritten to pretend the page was never published.

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, "..", "..");
const baseline = JSON.parse(
  readFileSync(path.join(root, "docs", "knowledge-library", "roadmap-500.json"), "utf8"),
);
const registryPaths = collectCurrentRegistryPaths(root);
const baselineConsolidated = baseline.pages.filter(
  (page) => page.routeStatus === "consolidated",
).length;
const postV1RegistryPaths = collectPostV1PublicRouteCohortPaths(root);

function liveGuidePair() {
  const live = baseline.pages.filter(
    (page) => page.routeStatus === "live" && page.pageFamily !== "pillar",
  );
  assert.ok(live.length >= 2, "fixture needs two live non-pillar guides");
  return { source: live[1], target: live[0] };
}

// Returns a roadmap clone with `source` consolidated into `target`, and the registry as
// the site would publish it once the source route redirects.
function consolidate({ consolidatedInto } = {}) {
  const { source, target } = liveGuidePair();
  const roadmap = structuredClone(baseline);
  const record = roadmap.pages.find((page) => page.id === source.id);
  record.routeStatus = "consolidated";
  record.consolidatedInto = consolidatedInto ?? target.path;
  const registry = new Set(registryPaths);
  registry.delete(source.path);
  return { roadmap, record, registry, source, target };
}

function run(roadmap, registry) {
  return validateRoadmap(roadmap, { registryPaths: registry, postV1RegistryPaths });
}

test("a live guide consolidated into another published guide passes and keeps its record", () => {
  const { roadmap, registry, source } = consolidate();
  const report = run(roadmap, registry);
  assert.equal(report.status, "pass");
  assert.equal(report.consolidatedCount, baselineConsolidated + 1);
  assert.equal(report.routeStatuses.consolidated, baselineConsolidated + 1);
  assert.equal(
    report.plannedCount,
    baseline.pages.filter((page) => page.routeStatus === "planned").length,
  );
  const before = baseline.pages.find((page) => page.id === source.id);
  const after = roadmap.pages.find((page) => page.id === source.id);
  for (const field of [
    "priorityLane",
    "productTruthScope",
    "libraryReadiness",
    "sourceRoles",
    "wave",
  ]) {
    assert.deepEqual(after[field], before[field], `${field} stays as it was while live`);
  }
});

test("the report counts exactly the consolidated records in the baseline", () => {
  const report = run(structuredClone(baseline), registryPaths);
  assert.equal(report.status, "pass");
  assert.equal(report.consolidatedCount, baselineConsolidated);
});

test("a consolidated record requires a consolidatedInto guide path", () => {
  const { roadmap, record, registry } = consolidate();
  delete record.consolidatedInto;
  assert.throws(() => run(roadmap, registry), /requires a consolidatedInto guide path/);
});

test("a consolidated record cannot point at a published route outside /guides/", () => {
  const nonGuide = baseline.pages.find(
    (page) => page.routeStatus === "live" && !page.path.startsWith("/guides/"),
  );
  assert.ok(nonGuide, "fixture needs a live route outside /guides/");
  const { roadmap, registry } = consolidate({ consolidatedInto: nonGuide.path });
  assert.ok(registry.has(nonGuide.path), "the target is a published registry route");
  assert.throws(() => run(roadmap, registry), /requires a consolidatedInto guide path/);
});

test("a consolidated record cannot point at itself", () => {
  const { source } = liveGuidePair();
  const { roadmap, registry } = consolidate({ consolidatedInto: source.path });
  assert.throws(() => run(roadmap, registry), /cannot be consolidated into itself/);
});

test("a consolidated record must point at a published guide", () => {
  const { roadmap, registry } = consolidate({
    consolidatedInto: "/guides/not-a-published-guide",
  });
  assert.throws(() => run(roadmap, registry), /consolidatedInto must be a published guide/);
});

test("a consolidated route that is still a public registry page fails", () => {
  // The existing published-route rule refuses it: the registry page is no longer live.
  const { roadmap, source } = consolidate();
  const registry = new Set(registryPaths);
  assert.ok(registry.has(source.path));
  assert.throws(
    () => run(roadmap, registry),
    new RegExp(`missing from immutable roadmap live routes.*${source.path}`),
  );
});

test("consolidatedInto is refused on a record that is not consolidated", () => {
  const { source, target } = liveGuidePair();
  const roadmap = structuredClone(baseline);
  roadmap.pages.find((page) => page.id === source.id).consolidatedInto = target.path;
  assert.throws(
    () => run(roadmap, registryPaths),
    /consolidatedInto is only allowed on consolidated records/,
  );
});

test("a pillar record cannot be consolidated", () => {
  const roadmap = structuredClone(baseline);
  const pillar = roadmap.pages.find(
    (page) => page.pageFamily === "pillar" && page.routeStatus === "live",
  );
  assert.ok(pillar, "fixture needs a live pillar");
  const { target } = liveGuidePair();
  pillar.routeStatus = "consolidated";
  pillar.consolidatedInto = target.path;
  const registry = new Set(registryPaths);
  registry.delete(pillar.path);
  assert.throws(() => run(roadmap, registry), /pillar records cannot be consolidated/);
});

test("other unknown route statuses are still refused", () => {
  const roadmap = structuredClone(baseline);
  roadmap.pages[0].routeStatus = "redirected";
  assert.throws(() => run(roadmap, registryPaths), /invalid routeStatus redirected/);
});
