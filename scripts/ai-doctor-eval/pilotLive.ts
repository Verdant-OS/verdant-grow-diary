// Free-only synthetic evaluation. No paid transport or fallback.
import { fileURLToPath } from "node:url";
import {
  baseRevision,
  direct,
  type Feature,
  pilot,
  type Row,
  type Send,
  sources,
} from "./pilot.ts";

const candidateRevision = "79f2af9018f8d1a81a54f922e075790fec6e5aa7";
export const paidLimitMicroUSD = 1_000_000;
const slots = { doctor: 18, coach: 9, catalog: 0 } as const;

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

// Planning only for a separately approved future evaluation. Never accepted
// as proof of a maximum charge and never connected to the free transport.
export function reserve(bounds: Bounds) {
  if (Object.keys(bounds).sort().join(",") !== "coach,doctor") {
    throw Error("Bounds must name exactly doctor and coach");
  }
  for (const n of [bounds.doctor, bounds.coach]) {
    if (!Number.isSafeInteger(n) || n <= 0 || n > paidLimitMicroUSD) {
      throw Error("Missing verified per-request upper cost");
    }
  }
  const total = slots.doctor * bounds.doctor + slots.coach * bounds.coach;
  if (total > paidLimitMicroUSD) throw Error("Pilot exceeds $1");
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

type Evaluation = {
  projectNumber: string;
  keyId: string;
  geminiKey: string;
  checkToken: string;
};

function validResource(projectNumber: string, keyId: string) {
  return /^[1-9][0-9]{0,18}$/.test(projectNumber) &&
    /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(keyId);
}

export function freeOptions(args: readonly string[]) {
  const [flag, base, next, toolingSha, projectNumber, keyId] = args;
  if (
    args.length !== 6 || flag !== "--free-only" || !base || !next ||
    !/^[a-f0-9]{40}$/.test(toolingSha) || !validResource(projectNumber, keyId)
  ) {
    throw Error(
      "Free-only pilot requires clean roots, reviewed tooling SHA, project number and key resource UUID",
    );
  }
  return { base, next, toolingSha, projectNumber, keyId };
}

// The immutable project number binds the API key resource to the billing
// project. Never send a secret in a URL or accept a local 'free' assertion.
export async function freeSend(
  { projectNumber, keyId, geminiKey, checkToken }: Evaluation,
  append: (row: unknown) => Promise<void>,
): Promise<Send> {
  if (
    !validResource(projectNumber, keyId) || !geminiKey || !checkToken || geminiKey === checkToken ||
    /\s/.test(geminiKey + checkToken)
  ) throw Error("Missing or invalid dedicated credentials");
  const original = globalThis.fetch;
  async function read(url: string): Promise<Record<string, unknown>> {
    try {
      const response = await original(url, {
        method: "GET",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
        headers: { Authorization: "Bearer " + checkToken, "Cache-Control": "no-cache" },
      });
      if (response.status !== 200 || response.redirected) throw Error();
      const data = await response.json();
      if (!data || typeof data !== "object" || Array.isArray(data) || "error" in data) {
        throw Error();
      }
      return data;
    } catch {
      throw Error("Free-tier evidence unavailable");
    }
  }
  const parent = "projects/" + projectNumber;
  const project = await read("https://cloudresourcemanager.googleapis.com/v3/" + parent);
  const id = project.projectId;
  if (
    project.name !== parent || project.state !== "ACTIVE" || typeof id !== "string" ||
    !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(id)
  ) throw Error("Evaluation project not verified");

  async function requireUnlinked() {
    const name = "projects/" + id + "/billingInfo";
    const billing = await read("https://cloudbilling.googleapis.com/v1/" + name);
    if (
      billing.name !== name || billing.projectId !== id ||
      billing.billingEnabled !== false || billing.billingAccountName !== ""
    ) {
      throw Error("Require explicit disabled billing and no linked account");
    }
  }

  await requireUnlinked();
  const keyName = parent + "/locations/global/keys/" + keyId;
  const keyUrl = "https://apikeys.googleapis.com/v2/" + keyName;
  const metadata = await read(keyUrl);
  const account = metadata.serviceAccountEmail;
  const targets = (metadata.restrictions as { apiTargets?: unknown } | undefined)?.apiTargets;
  if (
    metadata.name !== keyName || metadata.deleteTime !== undefined ||
    !Array.isArray(targets) || targets.length !== 1 ||
    targets[0]?.service !== "generativelanguage.googleapis.com" ||
    (account !== undefined && (typeof account !== "string" ||
      !account.endsWith("@" + id + ".iam.gserviceaccount.com")))
  ) {
    throw Error("Require a project-local, Gemini-only evaluation key");
  }
  const key = await read(keyUrl + "/keyString");
  if (key.keyString !== geminiKey) throw Error("Evaluation key does not match project");
  await append({ state: "verified", mode: "free-only", billingEnabled: false, linked: false });

  const left = { ...slots };
  return async (url, body, signal, trial) => {
    if (
      url !== direct || (trial.feature !== "doctor" && trial.feature !== "coach") ||
      left[trial.feature] <= 0
    ) throw Error("Unexpected request");
    left[trial.feature]--;
    const payload = JSON.stringify(body);
    await append({ ...trial, state: "started", reserved: 0 });
    // The billing read and generation are separate calls. Keep billing locked
    // off administratively for the whole run. No cached proof or retry.
    await requireUnlinked();
    signal.throwIfAborted();
    return original(direct, {
      method: "POST",
      signal,
      redirect: "error",
      headers: {
        Authorization: "Bearer " + geminiKey,
        "Content-Type": "application/json",
      },
      body: payload,
    });
  };
}

// Invalid handler results or truncation can happen even after a good HTTP
// response. Keep the offline comparison exhaustive, stop live on either.
export async function recordFree(row: Row, append: (row: Row) => Promise<void>) {
  await append(row);
  if (row.failureStage || row.outcome !== "ok") throw Error("Pilot stopped on unsuccessful trial");
}

async function main() {
  const { base, next, toolingSha, projectNumber, keyId } = freeOptions(Deno.args);
  const geminiKey = Deno.env.get("AI_DOCTOR_EVAL_GEMINI_API_KEY") ?? "";
  const checkToken = Deno.env.get("AI_PILOT_CHECK_TOKEN") ?? "";
  Deno.env.delete("AI_DOCTOR_EVAL_GEMINI_API_KEY");
  Deno.env.delete("AI_PILOT_CHECK_TOKEN");
  if (
    !geminiKey || !checkToken || Deno.env.get("GEMINI_API_KEY") ||
    Deno.env.get("GOOGLE_API_KEY") || Deno.env.get("LOVABLE_API_KEY")
  ) {
    throw Error("Require dedicated evaluation credentials only");
  }
  const tooling = fileURLToPath(new URL("../../", import.meta.url));
  const roots = [
    [tooling, toolingSha],
    [base, baseRevision],
    [next, candidateRevision],
  ];
  for (const [root, revision] of roots) {
    if (
      await git(root, "rev-parse", "HEAD") !== revision ||
      await git(root, "status", "--porcelain") || await git(root, "rev-parse", "--show-prefix")
    ) {
      throw Error("Expected clean pinned repository roots");
    }
  }
  const file = receiptUrl();
  await Deno.mkdir(new URL(".", file), { recursive: true });
  // The same exclusive filename also blocks reuse after a prior partial run.
  await Deno.writeTextFile(
    file,
    JSON.stringify({
      toolingSha,
      baseRevision,
      candidate: candidateRevision,
      mode: "free-only",
      authorizedMicroUSD: 0,
      reservedMicroUSD: 0,
      features: liveFeatures,
      started: new Date(),
      synthetic: true,
    }) + "\n",
    { createNew: true },
  );
  const append = (data: unknown) => {
    const line = JSON.stringify(data);
    if (line.includes(geminiKey) || line.includes(checkToken)) throw Error("Unsafe receipt");
    return Deno.writeTextFile(file, line + "\n", { append: true });
  };
  try {
    const send = await freeSend({ projectNumber, keyId, geminiKey, checkToken }, append);
    await pilot(
      await sources(base, true),
      await sources(next, false),
      send,
      (row) => recordFree(row, append),
      liveFeatures,
    );
  } catch {
    await append({ state: "stopped", actualCharges: "NOT_MEASURED" });
    throw Error("Pilot stopped. Preserve receipt. No retries.");
  }
  await append({
    completed: new Date(),
    manualQualityReview: "PENDING",
    actualCharges: "NOT_MEASURED",
    cultivarQa: "NOT_MEASURED (offline in this run)",
  });
  console.log("Synthetic comparison recorded in", file.href);
}
if (import.meta.main) await main();
