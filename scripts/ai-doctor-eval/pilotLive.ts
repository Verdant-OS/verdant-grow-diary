// Only run with a dedicated, externally capped Google account. A price estimate
// is not a spending limit. No production configuration or keys are used here.
import { baseRevision, direct, type Feature, pilot, type Send, sources } from "./pilot.ts";

export type Bounds = { doctor: number; coach: number };

// Cultivar Q&A stays offline in this run: it reserves nothing and sends no
// request, and its paid result is recorded as NOT_MEASURED.
export const liveFeatures: readonly Feature[] = ["doctor", "coach"];

// Always anchor the exclusive receipt to this tooling checkout, even when the
// operator starts the command from another working directory.
export function receiptUrl() {
  return new URL(
    "../../artifacts/ai-doctor-eval/pilot-" + baseRevision + ".jsonl",
    import.meta.url,
  );
}

// This checks the arithmetic of operator-supplied micro-USD reservations only.
// It cannot guarantee billed cost. Verify all-in bounds and an independently
// enforced account limit before live use. A delayed spend cap is insufficient.
// Reserve every slot before network access. Never refund a failed reservation.
export function reserve(bounds: Bounds) {
  if (Object.keys(bounds).sort().join(",") !== "coach,doctor") {
    throw Error("Bounds must name exactly doctor and coach");
  }
  for (const n of [bounds.doctor, bounds.coach]) {
    if (!Number.isSafeInteger(n) || n <= 0 || n > 1_000_000) {
      throw Error("Missing verified per-request upper cost");
    }
  }
  const total = 18 * bounds.doctor + 9 * bounds.coach;
  if (total > 1_000_000) throw Error("Pilot exceeds $1");
  return total;
}

async function git(cwd: string, ...args: string[]) {
  const output = await new Deno.Command("git", {
    cwd,
    args: ["--no-optional-locks", ...args],
    env: { GIT_TERMINAL_PROMPT: "0" },
    stdout: "piped",
    stderr: "null",
  }).output();
  if (!output.success) throw Error("Cannot verify checkout");
  return new TextDecoder().decode(output.stdout).trim();
}

// Every live request goes straight to Google with the dedicated evaluation key.
// The Lovable gateway is never contacted, and no production key is ever read.
export function liveSend(
  geminiKey: string,
  bounds: Bounds,
  started: (row: unknown) => Promise<void>,
): Send {
  const ceiling: Record<Feature, number> = {
    doctor: bounds.doctor,
    coach: bounds.coach,
    catalog: 0,
  };
  const left: Record<Feature, number> = { doctor: 18, coach: 9, catalog: 0 };
  const original = globalThis.fetch;
  return async (url, body, signal, trial) => {
    if (left[trial.feature] <= 0 || url !== direct) throw Error("Unexpected request");
    left[trial.feature] -= 1;
    await started({ ...trial, reserved: ceiling[trial.feature], state: "started" });
    return original(url, {
      method: "POST",
      signal,
      redirect: "error",
      headers: {
        Authorization: "Bearer " + geminiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  };
}

async function main() {
  const [flag, base, next, sha, boundsJSON] = Deno.args;
  if (
    flag !== "--paid-with-verified-ceilings" || !base || !next || !sha || !boundsJSON ||
    sha === baseRevision || !/^[0-9a-f]{40}$/.test(sha)
  ) {
    throw Error(
      "Supply explicit paid option, clean base and candidate roots, candidate SHA and verified ceilings",
    );
  }
  const bounds: Bounds = JSON.parse(boundsJSON);
  const reservedMicroUSD = reserve(bounds);
  for (const [root, revision] of [[base, baseRevision], [next, sha]]) {
    if (
      await git(root, "rev-parse", "HEAD") !== revision ||
      await git(root, "status", "--porcelain") || await git(root, "rev-parse", "--show-prefix")
    ) {
      throw Error("Expected distinct clean pinned repository roots");
    }
  }
  const gemini = Deno.env.get("AI_DOCTOR_EVAL_GEMINI_API_KEY")?.trim();
  if (!gemini || Deno.env.get("GEMINI_API_KEY") || Deno.env.get("LOVABLE_API_KEY")) {
    throw Error("Require the dedicated evaluation key only");
  }
  const file = receiptUrl();
  await Deno.mkdir(new URL(".", file), { recursive: true });
  // A fixed exclusive receipt survives interruption. Never start a replacement
  // run without reconciling the first receipt and receiving new authorization.
  await Deno.writeTextFile(
    file,
    JSON.stringify({
      baseRevision,
      candidate: sha,
      reservedMicroUSD,
      bounds,
      features: liveFeatures,
      started: new Date(),
      synthetic: true,
    }) + "\n",
    { createNew: true },
  );
  const append = (data: unknown) =>
    Deno.writeTextFile(file, JSON.stringify(data) + "\n", { append: true });
  await pilot(
    await sources(base, true),
    await sources(next, false),
    liveSend(gemini, bounds, append),
    append,
    liveFeatures,
  );
  await append({
    completed: new Date(),
    manualQualityReview: "PENDING",
    actualCharges: "NOT_MEASURED",
    cultivarQa: "NOT_MEASURED (offline in this run)",
  });
  console.log("Synthetic comparison recorded in", file.href);
}
if (import.meta.main) await main();
