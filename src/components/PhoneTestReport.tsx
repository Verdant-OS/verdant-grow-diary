import { useRef, useState } from "react";
import { ClipboardCopy, Plus, Smartphone } from "lucide-react";
import { Link } from "@/lib/react-router-compat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  PHONE_REPORT_DETAILS,
  PHONE_REPORT_SECTIONS,
  PHONE_REPORT_ISSUE_FIELDS,
  PHONE_REPORT_HANDOFF,
  initialPhoneReportFields,
  initialPhoneReportValues,
  phoneReportVerdict,
  formatPhoneTestReport,
  type PhoneReportField,
  type PhoneReportIssue,
} from "@/lib/phoneTestReportRules";

function ReportField({
  field,
  id,
  value,
  onChange,
}: {
  field: PhoneReportField;
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{field.label}</Label>
      {field.options ? (
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          {field.options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : field.kind === "textarea" ? (
        <Textarea
          id={id}
          value={value}
          maxLength={4000}
          className="text-base"
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <Input
          id={id}
          value={value}
          type={field.kind === "number" ? "number" : "text"}
          min={field.kind === "number" ? 0 : undefined}
          step={field.kind === "number" ? "any" : undefined}
          inputMode={field.kind === "number" ? "decimal" : "text"}
          placeholder="NOT_MEASURED"
          maxLength={500}
          className="min-h-11 text-base"
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </div>
  );
}

export default function PhoneTestReport() {
  const [values, setValues] = useState(initialPhoneReportValues);
  const [issues, setIssues] = useState<PhoneReportIssue[]>([]);
  const nextIssueId = useRef(1);
  const [copyState, setCopyState] = useState<"idle" | "copying" | "copied" | "fallback">("idle");
  const outputRef = useRef<HTMLTextAreaElement>(null);
  const report = formatPhoneTestReport(values, issues);
  const verdict = phoneReportVerdict(values, issues);
  function changeValue(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setCopyState("idle");
  }
  async function copyReport() {
    setCopyState("copying");
    try {
      await navigator.clipboard.writeText(report);
      setCopyState("copied");
    } catch {
      setCopyState("fallback");
      outputRef.current?.focus();
      outputRef.current?.select();
    }
  }
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-6 pb-16 sm:py-10">
      <header className="space-y-3">
        <Link
          to="/reports"
          className="inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4"
        >
          Back to Reports
        </Link>
        <div className="flex items-center gap-3">
          <Smartphone className="size-6 shrink-0 text-primary" aria-hidden="true" />
          <h1 className="text-2xl font-semibold">Week 1 phone-test report</h1>
        </div>
        <p className="text-muted-foreground">
          Fill out your checks, then copy the completed report to send or save elsewhere.
        </p>
        <p className="rounded-lg border border-border bg-muted p-3 text-sm">
          Not saved in Verdant. Leaving or refreshing this page clears your entries. Copy before
          leaving. No sensor readings are fetched or changed.
        </p>
      </header>
      <section
        className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-6"
        aria-labelledby="test-details"
      >
        <h2 id="test-details" className="text-lg font-semibold">
          Test details
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {PHONE_REPORT_DETAILS.map((field) => (
            <ReportField
              key={field.key}
              field={field}
              id={`details-${field.key}`}
              value={values[field.key]}
              onChange={(value) => changeValue(field.key, value)}
            />
          ))}
        </div>
      </section>
      <div className="space-y-2">
        <h2 className="text-xl font-semibold">Scorecard</h2>
        <p className="text-sm text-muted-foreground">
          Leave skipped or unverified checks as NOT_MEASURED. Blank measurements stay NOT_MEASURED;
          zero means you measured zero.
        </p>
      </div>
      {PHONE_REPORT_SECTIONS.map((section) => (
        <section
          key={section.id}
          className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-6"
          aria-labelledby={`heading-${section.id}`}
        >
          <h3 id={`heading-${section.id}`} className="font-semibold">
            {section.title}
          </h3>
          <p className="text-sm text-muted-foreground">{section.hint}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {section.fields.map((field) => (
              <ReportField
                key={field.key}
                field={field}
                id={`${section.id}-${field.key}`}
                value={values[`${section.id}.${field.key}`]}
                onChange={(value) => changeValue(`${section.id}.${field.key}`, value)}
              />
            ))}
          </div>
        </section>
      ))}
      <section className="space-y-4" aria-labelledby="issues-heading">
        <h2 id="issues-heading" className="text-xl font-semibold">
          Issues found
        </h2>
        <p className="text-sm text-muted-foreground">
          Add one block per bug. Screenshots are not uploaded here—attach them separately when
          sending the report.
        </p>
        {issues.length === 0 && (
          <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            No issues entered. This does not confirm there are no issues.
          </p>
        )}
        {issues.map((issue, index) => (
          <section
            key={issue.id}
            className="space-y-4 rounded-xl border border-border bg-card p-4"
            aria-labelledby={`issue-heading-${issue.id}`}
          >
            <h3 id={`issue-heading-${issue.id}`} className="font-semibold">
              Issue {index + 1}
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              {PHONE_REPORT_ISSUE_FIELDS.map((field) => (
                <ReportField
                  key={field.key}
                  field={field}
                  id={`issue-${issue.id}-${field.key}`}
                  value={issue.values[field.key]}
                  onChange={(value) => {
                    setIssues((current) =>
                      current.map((item) =>
                        item.id === issue.id
                          ? { ...item, values: { ...item.values, [field.key]: value } }
                          : item,
                      ),
                    );
                    setCopyState("idle");
                  }}
                />
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => {
                setIssues((current) => current.filter((item) => item.id !== issue.id));
                setCopyState("idle");
              }}
            >
              Remove issue {index + 1}
            </Button>
          </section>
        ))}
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full sm:w-auto"
          onClick={() => {
            const id = nextIssueId.current++;
            setIssues((current) => [
              ...current,
              { id, values: initialPhoneReportFields(PHONE_REPORT_ISSUE_FIELDS) },
            ]);
            setCopyState("idle");
          }}
        >
          <Plus aria-hidden="true" />
          Add issue
        </Button>
      </section>
      <section
        className="space-y-3 rounded-xl border border-border bg-card p-4 sm:p-6"
        aria-labelledby="verdict-heading"
      >
        <h2 id="verdict-heading" className="text-lg font-semibold">
          Week 2 readiness
        </h2>
        <p className="font-semibold" data-testid="phone-report-verdict">
          {verdict}
        </p>
        <p className="text-sm text-muted-foreground">
          GO requires all seven checks to PASS, verified Repeat Last and sensor safety answers, and
          no unresolved BLOCKER. Any failure or unsafe answer is NO-GO. Otherwise readiness stays
          NOT_MEASURED. This reflects your report, not an independent QA approval.
        </p>
      </section>
      <section className="space-y-3" aria-labelledby="handoff-heading">
        <h2 id="handoff-heading" className="text-lg font-semibold">
          Handoff rules
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
          {PHONE_REPORT_HANDOFF.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </section>
      <section className="space-y-3" aria-labelledby="copy-heading">
        <h2 id="copy-heading" className="text-lg font-semibold">
          Completed report
        </h2>
        <Button
          type="button"
          className="min-h-12 w-full"
          disabled={copyState === "copying"}
          onClick={copyReport}
        >
          <ClipboardCopy aria-hidden="true" />
          {copyState === "copying" ? "Copying…" : "Copy completed report"}
        </Button>
        <p role="status" aria-live="polite" className="text-sm">
          {copyState === "copied"
            ? "Report copied. Paste it into your message or notes."
            : copyState === "fallback"
              ? "Automatic copy is unavailable. The report text is selected below; use your phone’s Copy command."
              : "You can copy a partial report; unverified checks remain NOT_MEASURED."}
        </p>
        <Label htmlFor="phone-report-output">Report text — copy manually if needed</Label>
        <Textarea
          id="phone-report-output"
          ref={outputRef}
          readOnly
          value={report}
          className="min-h-64 text-base"
        />
      </section>
    </main>
  );
}
