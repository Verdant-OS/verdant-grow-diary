import { describe, expect, it } from "vitest";
import {
  formatPhoneTestReport,
  initialPhoneReportFields,
  initialPhoneReportValues,
  PHONE_REPORT_ISSUE_FIELDS,
  PHONE_REPORT_SECTIONS,
  phoneReportVerdict,
} from "@/lib/phoneTestReportRules";
function passingValues() {
  const values = initialPhoneReportValues();
  for (const section of PHONE_REPORT_SECTIONS) values[`${section.id}.result`] = "PASS";
  return {
    ...values,
    "repeat.draft": "YES",
    "repeat.duplicate": "NO",
    "missing.shown": "YES",
    "missing.fake": "NO",
    "offline.shown": "YES",
    "offline.fake": "NO",
  };
}
describe("copy-only phone test report", () => {
  it("keeps every unverified check and missing measurement NOT_MEASURED", () => {
    const values = initialPhoneReportValues();
    expect(phoneReportVerdict(values, [])).toBe("NOT_MEASURED");
    expect(formatPhoneTestReport(values, [])).toContain("Taps: NOT_MEASURED");
    expect(
      PHONE_REPORT_SECTIONS.every((section) => values[`${section.id}.result`] === "NOT_MEASURED"),
    ).toBe(true);
  });
  it("permits GO only for all checks and verified safety answers", () => {
    expect(phoneReportVerdict(passingValues(), [])).toBe("GO FOR WEEK 2");
    expect(phoneReportVerdict({ ...passingValues(), "offline.result": "NOT_MEASURED" }, [])).toBe(
      "NOT_MEASURED",
    );
    expect(phoneReportVerdict({ ...passingValues(), "repeat.draft": "NOT_MEASURED" }, [])).toBe(
      "NOT_MEASURED",
    );
  });
  it("blocks Week 2 on any failed check", () => {
    for (const section of PHONE_REPORT_SECTIONS)
      expect(phoneReportVerdict({ ...passingValues(), [`${section.id}.result`]: "FAIL" }, [])).toBe(
        "NO-GO: FIX BLOCKERS FIRST",
      );
  });
  it.each([
    ["repeat.draft", "NO"],
    ["repeat.duplicate", "YES"],
    ["missing.fake", "YES"],
    ["offline.fake", "YES"],
    ["missing.shown", "NO"],
    ["offline.shown", "NO"],
  ])("blocks unsafe %s even if the result was marked PASS", (key, value) => {
    expect(phoneReportVerdict({ ...passingValues(), [key]: value }, [])).toBe(
      "NO-GO: FIX BLOCKERS FIRST",
    );
  });
  it("blocks on a blocker and leaves unclassified issues unverified", () => {
    const values = initialPhoneReportFields(PHONE_REPORT_ISSUE_FIELDS);
    expect(
      phoneReportVerdict(passingValues(), [{ id: 1, values: { ...values, severity: "BLOCKER" } }]),
    ).toBe("NO-GO: FIX BLOCKERS FIRST");
    expect(
      phoneReportVerdict(passingValues(), [
        { id: 1, values: { ...values, happened: "Save covered" } },
      ]),
    ).toBe("NOT_MEASURED");
    expect(
      phoneReportVerdict(passingValues(), [
        { id: 1, values: { ...values, severity: "MINOR", happened: "Typo" } },
      ]),
    ).toBe("GO FOR WEEK 2");
  });
  it("preserves measured zero, issue text, and deterministic output", () => {
    const values = { ...initialPhoneReportValues(), tent: "Tent A", "repeat.taps": "0" };
    const issues = [
      {
        id: 9,
        values: {
          ...initialPhoneReportFields(PHONE_REPORT_ISSUE_FIELDS),
          happened: "Save covered\nby keyboard",
        },
      },
    ];
    const report = formatPhoneTestReport(values, issues);
    expect(report).toContain("Tent tested: Tent A");
    expect(report).toContain("Taps: 0");
    expect(report).toContain("Save covered\nby keyboard");
    expect(report).toContain("5a. Missing sensor check");
    expect(report).toContain("5b. Offline sensor check");
    expect(report).toBe(formatPhoneTestReport(values, issues));
  });
  it("never treats unknown results as passed", () => {
    expect(phoneReportVerdict({ ...passingValues(), "plants.result": "unknown" }, [])).toBe(
      "NOT_MEASURED",
    );
    expect(phoneReportVerdict({}, [])).toBe("NOT_MEASURED");
  });
});
