// Only run with dedicated, externally capped accounts. A price estimate is
// not a spending limit. No production configuration or keys are used here.
import { baseRevision, direct, gateway, pilot, type Send, sources } from "./pilot.ts";

type Bounds = { doctor: number; coach: number; catalog: number };

// Always anchor the exclusive receipt to this tooling checkout, even when the
// operator starts the command from another working directory.
export function receiptUrl() {
  return new URL(
    "../../artifacts/ai-doctor-eval/pilot-" + baseRevision + ".jsonl",
    import.meta.url,
  );
}

// Bounds are verified all-in upper charges per capped request (micro-USD).
// Reserve every slot before network access. Never refund a failed reservation.
export function reserve(bounds: Bounds) {
  for (const n of [bounds.doctor, bounds.coach, bounds.catalog]) {
    if (!Number.isSafeInteger(n) || n <= 0 || n > 1_000_000) {
      throw Error("Missing verified per-request upper cost");
    }
  }
  const total = 18 * bounds.doctor + 9 * bounds.coach + 9 * bounds.catalog;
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
  const lovable = Deno.env.get("LOVABLE_EVAL_API_KEY")?.trim();
  if (
    !gemini || !lovable || gemini === lovable || Deno.env.get("GEMINI_API_KEY") ||
    Deno.env.get("LOVABLE_API_KEY")
  ) {
    throw Error("Require distinct dedicated evaluation keys only");
  }
  const original = globalThis.fetch;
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
      started: new Date(),
      synthetic: true,
    }) + "\n",
    { createNew: true },
  );
  const append = (data: unknown) =>
    Deno.writeTextFile(file, JSON.stringify(data) + "\n", { append: true });
  const left = { doctor: 18, coach: 9, catalog: 9 };
  const send: Send = async (url, body, signal, trial) => {
    if (--left[trial.feature] < 0 || url !== (trial.feature === "catalog" ? gateway : direct)) {
      throw Error("Unexpected request");
    }
    await append({ ...trial, reserved: bounds[trial.feature], state: "started" });
    return original(url, {
      method: "POST",
      signal,
      redirect: "error",
      headers: {
        Authorization: "Bearer " + (url === gateway ? lovable : gemini),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  };
  await pilot(await sources(base, true), await sources(next, false), send, append);
  await append({
    completed: new Date(),
    manualQualityReview: "PENDING",
    actualCharges: "NOT_MEASURED",
  });
  console.log("Synthetic comparison recorded in", file.href);
}
if (import.meta.main) await main();
