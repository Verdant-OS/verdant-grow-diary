export const NOT_MEASURED = "NOT_MEASURED";
export const RESULT_OPTIONS = [NOT_MEASURED, "PASS", "FAIL"];
export const YES_NO_OPTIONS = [NOT_MEASURED, "YES", "NO"];
export interface PhoneReportField {
  key: string;
  label: string;
  options?: string[];
  kind?: "number" | "textarea";
}
export interface PhoneReportSection {
  id: string;
  title: string;
  hint: string;
  fields: PhoneReportField[];
}
const result = (): PhoneReportField => ({
  key: "result",
  label: "Result",
  options: RESULT_OPTIONS,
});
const timing = (): PhoneReportField[] => [
  { key: "taps", label: "Taps", kind: "number" },
  { key: "seconds", label: "Seconds", kind: "number" },
];
export const PHONE_REPORT_DETAILS: PhoneReportField[] = [
  { key: "date", label: "Date / time (CT)" },
  { key: "phone", label: "Phone / browser" },
  { key: "url", label: "Site URL tested" },
  { key: "version", label: "App version / full commit SHA" },
  { key: "tent", label: "Tent tested" },
];
export const PHONE_REPORT_SECTIONS: PhoneReportSection[] = [
  {
    id: "plants",
    title: "1. Plants above fold (#1)",
    hint: "Plants are visible immediately after opening the tent, without scrolling.",
    fields: [result(), { key: "scrolls", label: "Scrolls needed to reach plants", kind: "number" }],
  },
  {
    id: "repeat",
    title: "2. Repeat Whole-Tent log (#2, #3, #4)",
    hint: "Repeat Last fills a draft only. Nothing saves until you manually tap Save. Repeated taps must not create duplicate entries.",
    fields: [
      result(),
      ...timing(),
      { key: "draft", label: "Draft only before manual Save?", options: YES_NO_OPTIONS },
      { key: "duplicate", label: "Duplicate entry created?", options: YES_NO_OPTIONS },
    ],
  },
  {
    id: "single",
    title: "3. Single-plant log (#2, #3)",
    hint: "Check that the entry applies to the selected plant only.",
    fields: [result(), ...timing()],
  },
  {
    id: "photo",
    title: "4. 1-tap photo log (#6)",
    hint: "Choose the action you measured. Opening the camera and saving a photo are different measurements.",
    fields: [
      result(),
      {
        key: "action",
        label: "Photo action measured",
        options: [NOT_MEASURED, "Open camera", "Save photo", "Other"],
      },
      { key: "other", label: "Other photo action" },
      ...timing(),
    ],
  },
  {
    id: "missing",
    title: "5a. Missing sensor check",
    hint: "No reading is available for the selected tent. Show it as missing; never substitute a reading or default.",
    fields: [
      result(),
      { key: "shown", label: "Missing reading clearly shown?", options: YES_NO_OPTIONS },
      { key: "fake", label: "Invented / default reading shown?", options: YES_NO_OPTIONS },
    ],
  },
  {
    id: "offline",
    title: "5b. Offline sensor check",
    hint: "The sensor connection is unavailable. Any retained reading must show its captured time and must not appear live or current.",
    fields: [
      result(),
      { key: "shown", label: "Offline state clearly shown?", options: YES_NO_OPTIONS },
      { key: "fake", label: "Invented or falsely current reading shown?", options: YES_NO_OPTIONS },
    ],
  },
  {
    id: "empty",
    title: "6. Empty-tent Repeat pill hidden (#4)",
    hint: "Check an empty tent separately from your populated tent.",
    fields: [result()],
  },
];
export const PHONE_REPORT_ISSUE_FIELDS: PhoneReportField[] = [
  { key: "severity", label: "Severity", options: [NOT_MEASURED, "BLOCKER", "MINOR"] },
  {
    key: "item",
    label: "Item",
    options: [
      NOT_MEASURED,
      "#1 Sensor strip",
      "#2 Log drawer",
      "#3 Plant chips",
      "#4 Repeat pill",
      "#6 Camera",
    ],
  },
  { key: "happened", label: "What happened", kind: "textarea" },
  { key: "expected", label: "Expected", kind: "textarea" },
  { key: "steps", label: "Steps to reproduce", kind: "textarea" },
  {
    key: "frequency",
    label: "Frequency",
    options: [NOT_MEASURED, "Every time", "Sometimes", "Once"],
  },
  { key: "screenshot", label: "Screenshot attached?", options: YES_NO_OPTIONS },
];
export const PHONE_REPORT_HANDOFF = [
  "Frontend UI fixes only: NO database, schema, or billing changes.",
  "Sensors stay strictly read-only. Missing/offline data stays missing/offline.",
  "Never invent readings, doses, or defaults. Repeat Last requires manual Save.",
  "Lovable: fix BLOCKER items first and list exact files changed.",
  "Antigravity QA: advisory only—verify repros, edge cases, and regressions before Week 2.",
];
export type PhoneReportValues = Record<string, string>;
export interface PhoneReportIssue {
  id: number;
  values: PhoneReportValues;
}
export function initialPhoneReportFields(fields: PhoneReportField[]): PhoneReportValues {
  return Object.fromEntries(fields.map((field) => [field.key, field.options ? NOT_MEASURED : ""]));
}
export function initialPhoneReportValues(): PhoneReportValues {
  return Object.fromEntries([
    ...PHONE_REPORT_DETAILS.map((field) => [field.key, ""]),
    ...PHONE_REPORT_SECTIONS.flatMap((section) =>
      Object.entries(initialPhoneReportFields(section.fields)).map(([key, value]) => [
        `${section.id}.${key}`,
        value,
      ]),
    ),
  ]);
}
function display(value: string | undefined): string {
  return value?.trim() || NOT_MEASURED;
}
export function phoneReportVerdict(values: PhoneReportValues, issues: PhoneReportIssue[]): string {
  const failed = PHONE_REPORT_SECTIONS.some((section) => values[`${section.id}.result`] === "FAIL");
  const unsafe =
    values["repeat.draft"] === "NO" ||
    values["repeat.duplicate"] === "YES" ||
    values["missing.fake"] === "YES" ||
    values["offline.fake"] === "YES" ||
    values["missing.shown"] === "NO" ||
    values["offline.shown"] === "NO";
  if (failed || unsafe || issues.some((issue) => issue.values.severity === "BLOCKER"))
    return "NO-GO: FIX BLOCKERS FIRST";
  const unclassifiedIssue = issues.some(
    (issue) =>
      Object.values(issue.values).some((value) => value.trim() && value !== NOT_MEASURED) &&
      !["BLOCKER", "MINOR"].includes(issue.values.severity),
  );
  const safetyVerified =
    values["repeat.draft"] === "YES" &&
    values["repeat.duplicate"] === "NO" &&
    values["missing.shown"] === "YES" &&
    values["missing.fake"] === "NO" &&
    values["offline.shown"] === "YES" &&
    values["offline.fake"] === "NO";
  return !unclassifiedIssue &&
    safetyVerified &&
    PHONE_REPORT_SECTIONS.every((section) => values[`${section.id}.result`] === "PASS")
    ? "GO FOR WEEK 2"
    : NOT_MEASURED;
}
export function formatPhoneTestReport(
  values: PhoneReportValues,
  issues: PhoneReportIssue[],
): string {
  return [
    "VERDANT WEEK 1 PHONE TEST REPORT",
    ...PHONE_REPORT_DETAILS.map((field) => `${field.label}: ${display(values[field.key])}`),
    `Verdict: ${phoneReportVerdict(values, issues)}`,
    "",
    "--- SCORECARD ---",
    ...PHONE_REPORT_SECTIONS.flatMap((section) => [
      section.title,
      section.hint,
      ...section.fields.map(
        (field) => `${field.label}: ${display(values[`${section.id}.${field.key}`])}`,
      ),
      "",
    ]),
    "--- ISSUES FOUND ---",
    ...(issues.length
      ? issues.flatMap((issue, index) => [
          `[ISSUE ${index + 1}]`,
          ...PHONE_REPORT_ISSUE_FIELDS.map(
            (field) => `${field.label}: ${display(issue.values[field.key])}`,
          ),
          "",
        ])
      : ["No issues entered; this is not proof that no issues exist."]),
    "",
    "--- VERDICT RULE ---",
    "GO requires all seven checks to PASS, verified Repeat Last and sensor safety checks, and no unresolved BLOCKER. Any failure or unsafe result is NO-GO. Unverified checks remain NOT_MEASURED.",
    "",
    "--- HANDOFF RULES ---",
    ...PHONE_REPORT_HANDOFF.map((rule) => `- ${rule}`),
  ].join("\n");
}
