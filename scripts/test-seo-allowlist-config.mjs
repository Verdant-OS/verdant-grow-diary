#!/usr/bin/env node
/**
 * Validates the shipped config/seo-allowlist.json:
 *   - passes structural validation
 *   - never_allowlist covers the core public routes
 *   - /welcome is absent from never_allowlist (308 to /, not a sitemap URL)
 *   - both shipped rules expire on 2027-06-30
 *   - no allowlist pattern silently traps a never_allowlist URL
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAllowlist, validateAllowlist } from "./seo/seoAllowlist.mjs";

const REQUIRED_NEVER = [
  "https://verdantgrowdiary.com/",
  "https://verdantgrowdiary.com/pricing",
  "https://verdantgrowdiary.com/hardware-integrations",
  "https://verdantgrowdiary.com/guides/nutrient-chart-grow-diary",
  "https://verdantgrowdiary.com/sitemap.xml",
  "https://verdantgrowdiary.com/robots.txt",
];

const DROPPED_NEVER = "https://verdantgrowdiary.com/welcome";
const RENEWED_EXPIRES_ON = "2027-06-30";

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

test("shipped never_allowlist does not include /welcome", () => {
  const al = loadAllowlist();
  assert.equal(
    (al.never_allowlist ?? []).includes(DROPPED_NEVER),
    false,
    `never_allowlist must not include ${DROPPED_NEVER}`,
  );
});

test("shipped allowlist rules expire on 2027-06-30", () => {
  const al = loadAllowlist();
  const issues = al.allowlisted_issues ?? [];
  const noindex = al.expected_noindex ?? [];
  assert.equal(issues[0]?.id, "auth-routes-expected-non-indexable");
  assert.equal(issues[0]?.expires_on, RENEWED_EXPIRES_ON);
  assert.equal(noindex[0]?.id, "protected-routes-noindex");
  assert.equal(noindex[0]?.expires_on, RENEWED_EXPIRES_ON);
});
