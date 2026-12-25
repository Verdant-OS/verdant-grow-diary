#!/usr/bin/env node
/**
 * Validates the shipped config/seo-allowlist.json:
 *   - passes structural validation
 *   - never_allowlist covers the core public routes
 *   - no allowlist pattern silently traps a never_allowlist URL
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAllowlist, simulateAllowlistForUrls, validateAllowlist } from "./seo/seoAllowlist.mjs";

const REQUIRED_NEVER = [
  "https://verdantgrowdiary.com/",
  "https://verdantgrowdiary.com/pricing",
  "https://verdantgrowdiary.com/hardware-integrations",
  "https://verdantgrowdiary.com/guides/nutrient-chart-grow-diary",
  "https://verdantgrowdiary.com/sitemap.xml",
  "https://verdantgrowdiary.com/robots.txt",
];

test("shipped allowlist is structurally valid", () => {
  const al = loadAllowlist();
  const errs = validateAllowlist(al);
  assert.deepEqual(errs, [], `errors: ${errs.join("; ")}`);
});

test("shipped allowlist protects core public routes via never_allowlist", () => {
  const al = loadAllowlist();
  for (const url of REQUIRED_NEVER) {
    assert.ok((al.never_allowlist ?? []).includes(url), `never_allowlist must include ${url}`);
  }
});

test("the /welcome redirect is neither a required target nor a suppressed URL", () => {
  const [welcome] = simulateAllowlistForUrls(
    ["https://verdantgrowdiary.com/welcome"],
    loadAllowlist(),
    "2027-06-30T23:59:59Z",
  );
  assert.equal(welcome.classification, "no_match");
});

test("both auth exceptions apply through June 30, 2027 UTC and expire on July 1", () => {
  const al = loadAllowlist();
  const urls = ["https://verdantgrowdiary.com/auth"];
  const [active] = simulateAllowlistForUrls(urls, al, "2027-06-30T23:59:59Z");
  assert.equal(active.classification, "suppressed");
  assert.equal(active.would_be_expected_noindex, true);

  const [expired] = simulateAllowlistForUrls(urls, al, "2027-07-01T00:00:00Z");
  assert.equal(expired.classification, "expired_allowlist");
  assert.deepEqual(expired.would_suppress_issue_types, []);
  assert.equal(expired.would_be_expected_noindex, false);
});
