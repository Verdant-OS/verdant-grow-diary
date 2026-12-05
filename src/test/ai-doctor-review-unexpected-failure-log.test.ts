/**
 * ai-doctor-review's outer catch names the stage it reached and the thrown
 * value's class, never its message.
 *
 * Live failure 2026-12-03 11:57 and 11:58 UTC: two POSTs returned HTTP 200 and
 * logged only `ai-doctor-review status=unexpected`, so nothing said which step
 * threw. These tests call the real handler with an injected client that throws
 * at a chosen step and read the console line it writes.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatAiDoctorUnexpectedLog,
  safeThrownName,
} from "../../supabase/functions/_shared/aiDoctorUnexpectedFailureLogRules.ts";

const USER_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const IDEMPOTENCY_KEY = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
// Test fixtures only. The HMAC key must be at least 32 bytes long.
const FIXTURE_HMAC = "0123456789abcdef".repeat(2);
const FIXTURE_MODEL_KEY = ["fixture", "model", "key"].join("-");
// Free text that must never reach a log line.
const LEAK_MARKER = "leak.example";
const THROWN_TEXT = `https://${LEAK_MARKER}/path grower note`;

async function loadDoctor() {
  const specifier = "../../supabase/functions/ai-doctor-review/index.ts";
  return import(/* @vite-ignore */ specifier);
}

function installDenoEnv(values: Record<string, string>): () => void {
  const host = globalThis as { Deno?: { env: { get(name: string): string | undefined } } };
  const previous = host.Deno;
  host.Deno = { env: { get: (name: string) => values[name] } };
  return () => {
    host.Deno = previous;
  };
}

const ENV: Record<string, string> = {
  SUPABASE_URL: "https://project.supabase.co",
  SUPABASE_ANON_KEY: "test-anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
  PAYMENTS_ENVIRONMENT: "live",
  LOVABLE_API_KEY: FIXTURE_MODEL_KEY,
  AI_DOCTOR_RECEIPT_HMAC_KEY: FIXTURE_HMAC,
  AI_DOCTOR_RECEIPT_HMAC_KEY_ID: "test-key",
};

function doctorPacket() {
  const capturedAt = new Date(Date.now() - 60_000).toISOString();
  return {
    schemaVersion: 1,
    plant: { strain: "Northern Lights", stage: "flower", medium: "coco", potSize: "11 L" },
    readiness: { state: "strong", evidence: ["sensor-snapshot"], missing: [] },
    recentEvents: [],
    recentSensorSnapshot: {
      capturedAt,
      severity: "ok",
      readings: [{ field: "humidity_pct", value: 50, unit: "%" }],
    },
    recentSensorSnapshotAnnotation: {
      line: "[source=manual, trust=medium] humidity_pct=50 %",
      source: "manual",
      stale: false,
      trust: "medium",
      includesValues: true,
      safetyNotes: [],
      missingInformationHints: [],
    },
  };
}

function doctorRequest(): Request {
  return new Request("https://project.supabase.co/functions/v1/ai-doctor-review", {
    method: "POST",
    headers: { Authorization: "Bearer test-jwt", "Content-Type": "application/json" },
    body: JSON.stringify({ packet: doctorPacket(), idempotencyKey: IDEMPOTENCY_KEY }),
  });
}

/** A client whose getUser or ai_credit_spend throws, as chosen. */
function throwingClient(throwAt: "getUser" | "ai_credit_spend") {
  return () => ({
    auth: {
      getUser: () => {
        if (throwAt === "getUser") throw new TypeError(THROWN_TEXT);
        return Promise.resolve({ data: { user: { id: USER_ID } } });
      },
    },
    rpc: (name: string) => {
      if (name === "ai_credit_spend" && throwAt === "ai_credit_spend") {
        throw new RangeError(THROWN_TEXT);
      }
      return Promise.resolve({ data: null, error: { message: "unexpected rpc" } });
    },
    from: () => {
      throw new Error("table read was not expected");
    },
  });
}

async function runAndCapture(throwAt: "getUser" | "ai_credit_spend") {
  const { handleAiDoctorReviewRequest } = await loadDoctor();
  const logged: string[] = [];
  const spy = vi.spyOn(console, "log").mockImplementation((...args: unknown[]) => {
    logged.push(args.map(String).join(" "));
  });
  const restoreEnv = installDenoEnv(ENV);
  try {
    const response = await handleAiDoctorReviewRequest(doctorRequest(), {
      createClient: throwingClient(throwAt),
    });
    const body = (await response.json()) as { ok?: boolean; reason?: string };
    return { status: response.status, body, logged };
  } finally {
    restoreEnv();
    spy.mockRestore();
  }
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ai-doctor-review unexpected-failure log line", () => {
  it("names the auth stage and error class when getUser throws, with no spend", async () => {
    const { status, body, logged } = await runAndCapture("getUser");
    expect(status).toBe(200);
    expect(body).toEqual({ ok: false, reason: "http" });
    expect(logged).toContain(
      "ai-doctor-review status=unexpected stage=auth error=TypeError spend_may_exist=no",
    );
    expect(logged.join("\n")).not.toContain(LEAK_MARKER);
  });

  it("names the credit_spend stage and marks a possible spend when the spend RPC throws", async () => {
    const { status, body, logged } = await runAndCapture("ai_credit_spend");
    expect(status).toBe(200);
    expect(body).toEqual({ ok: false, reason: "result_pending" });
    expect(logged).toContain(
      "ai-doctor-review status=unexpected stage=credit_spend error=RangeError spend_may_exist=yes",
    );
    expect(logged.join("\n")).not.toContain(LEAK_MARKER);
  });
});

describe("safeThrownName", () => {
  it("returns an Error subclass name and never the message", () => {
    expect(safeThrownName(new TypeError(THROWN_TEXT))).toBe("TypeError");
    class FunctionsFetchError extends Error {
      override name = "FunctionsFetchError";
    }
    expect(safeThrownName(new FunctionsFetchError("boom"))).toBe("FunctionsFetchError");
  });

  it("refuses a name that is not identifier-shaped", () => {
    expect(safeThrownName({ name: THROWN_TEXT })).toBe("unknown");
    expect(safeThrownName({ name: "has space" })).toBe("unknown");
  });

  it("maps non-object throws to fixed words", () => {
    expect(safeThrownName(THROWN_TEXT)).toBe("string");
    expect(safeThrownName(42)).toBe("number");
    expect(safeThrownName(null)).toBe("null");
    expect(safeThrownName(undefined)).toBe("undefined");
  });

  it("survives a getter that throws", () => {
    const hostile = Object.defineProperty({}, "name", {
      get() {
        throw new Error(THROWN_TEXT);
      },
    });
    expect(safeThrownName(hostile)).toBe("unreadable");
  });
});

describe("formatAiDoctorUnexpectedLog", () => {
  it("writes one fixed-shape line", () => {
    expect(
      formatAiDoctorUnexpectedLog({
        stage: "packet",
        thrown: new SyntaxError(THROWN_TEXT),
        creditSpendMayExist: false,
      }),
    ).toBe("ai-doctor-review status=unexpected stage=packet error=SyntaxError spend_may_exist=no");
  });
});
