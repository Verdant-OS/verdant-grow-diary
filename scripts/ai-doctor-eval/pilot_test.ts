import { direct, gateway, pilot, type Row, type Send, sources } from "./pilot.ts";
import { fileURLToPath } from "node:url";
import {
  freeOptions,
  freeSend,
  liveFeatures,
  paidLimitMicroUSD,
  receiptUrl,
  recordFree,
  reserve,
} from "./pilotLive.ts";
function assert(ok: unknown, msg: string): asserts ok {
  if (!ok) throw Error(msg);
}
const here = fileURLToPath(new URL("../../", import.meta.url));
const candidateDir = Deno.args[0];
Deno.test("the exclusive pilot receipt is anchored to the tooling checkout", () => {
  const dir = new URL("../../artifacts/ai-doctor-eval/", import.meta.url);
  assert(
    new URL(".", receiptUrl()).href === dir.href &&
      /pilot-[0-9a-f]{40}\.jsonl$/.test(receiptUrl().href),
    "receipt path",
  );
});
Deno.test("refuses missing or fractional ceilings and any total above one dollar", () => {
  const valid = { doctor: 35000, coach: 20000 };
  assert(reserve(valid) === 810000, "reserve the 27 paid trials");
  for (const coach of [0, NaN, Infinity, -1, 1.5, 220000]) {
    let blocked = false;
    try {
      reserve({ ...valid, coach });
    } catch {
      blocked = true;
    }
    assert(blocked, "invalid or over-budget amount");
  }
  const withCatalog = { doctor: 35000, coach: 20000, catalog: 10000 };
  let blockedCatalog = false;
  try {
    reserve(withCatalog);
  } catch {
    blockedCatalog = true;
  }
  assert(blockedCatalog, "Q&A is offline and reserves nothing");
});
const evaluation = {
  projectNumber: "123456789012",
  keyId: "aaaaaaaa-1234-5678-9012-aaaaaaaaaaaa",
  geminiKey: "synthetic-generation-credential",
  checkToken: "synthetic-check-credential",
};
const project = { name: "projects/123456789012", projectId: "pilot-test", state: "ACTIVE" };
const billing = {
  name: "projects/pilot-test/billingInfo",
  projectId: "pilot-test",
  billingEnabled: false,
  billingAccountName: "",
};

Deno.test("only free-only with a pinned tooling revision and project resource is accepted", () => {
  const args = [
    "--free-only",
    "base",
    "next",
    "f".repeat(40),
    evaluation.projectNumber,
    evaluation.keyId,
  ];
  assert(freeOptions(args).keyId === evaluation.keyId, "valid free options");
  for (
    const invalid of [
      [],
      ["--paid-with-verified-ceilings", "base", "next", "f".repeat(40), '{"doctor":1,"coach":1}'],
      ["--paid-with-verified-ceilings", ...args.slice(1)],
      [...args, "override"],
      [...args.slice(0, 3), "main", ...args.slice(4)],
      [...args.slice(0, 4), "../other", evaluation.keyId],
      [...args.slice(0, 5), evaluation.geminiKey],
      [...args.slice(0, 5), evaluation.keyId + "?alt=json"],
    ]
  ) {
    let rejected = false;
    try {
      freeOptions(invalid);
    } catch {
      rejected = true;
    }
    assert(rejected, "reject alternate modes and malformed resources");
  }
  assert(
    paidLimitMicroUSD === 1_000_000 && reserve({ doctor: 45055, coach: 21000 }) === 999990,
    "future paid ceiling",
  );
  let over = false;
  try {
    reserve({ doctor: 45056, coach: 21000 });
  } catch {
    over = true;
  }
  assert(over, "smallest possible total above one dollar");
});

const keyMetadata = {
  name: project.name + "/locations/global/keys/" + evaluation.keyId,
  restrictions: { apiTargets: [{ service: "generativelanguage.googleapis.com" }] },
  serviceAccountEmail: "eval@pilot-test.iam.gserviceaccount.com",
};
type Evidence = {
  metadata?: unknown;
  project?: unknown;
  billing?: (read: number) => unknown;
  key?: unknown;
};
async function mockGoogle(
  evidence: Evidence = {},
  generate: typeof fetch = () => Promise.reject(Error("unexpected generation")),
  credentials = evaluation,
) {
  const original = globalThis.fetch;
  const receipt: unknown[] = [];
  const calls = { billing: 0, key: 0, generation: 0, project: 0 };
  const append = (row: unknown) => {
    receipt.push(row);
    return Promise.resolve();
  };
  globalThis.fetch = (input, init) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    assert(init?.redirect === "error", "deny redirects");
    assert(
      !url.includes(evaluation.geminiKey) && !url.includes(evaluation.checkToken),
      "no URL secrets",
    );
    if (url === direct) {
      calls.generation++;
      assert(
        init?.method === "POST" &&
          headers.get("Authorization") === "Bearer " + evaluation.geminiKey,
        "generation key only",
      );
      assert(
        !headers.has("x-goog-user-project") && !String(init.body).includes(evaluation.checkToken),
        "no quota override or control token",
      );
      return generate(input, init);
    }
    assert(
      init?.method === "GET" && init.cache === "no-store" &&
        headers.get("Authorization") === "Bearer " + evaluation.checkToken && !init.body,
      "read-only evidence",
    );
    let data;
    if (url === "https://cloudresourcemanager.googleapis.com/v3/projects/123456789012") {
      calls.project++;
      data = evidence.project ?? project;
    } else if (url === "https://cloudbilling.googleapis.com/v1/projects/pilot-test/billingInfo") {
      calls.billing++;
      data = evidence.billing ? evidence.billing(calls.billing) : billing;
    } else if (url === "https://apikeys.googleapis.com/v2/" + keyMetadata.name) {
      data = evidence.metadata ?? keyMetadata;
    } else if (url === "https://apikeys.googleapis.com/v2/" + keyMetadata.name + "/keyString") {
      calls.key++;
      data = evidence.key ?? { keyString: evaluation.geminiKey };
    } else throw Error("unapproved endpoint");
    return Promise.resolve(data instanceof Response ? data : Response.json(data));
  };
  try {
    const send = await freeSend(credentials, append);
    return { calls, receipt, send, append };
  } catch (error) {
    return { calls, receipt, error };
  } finally {
    globalThis.fetch = original;
  }
}

Deno.test("free-only preflight refuses linked, absent, mismatched or unavailable evidence before generation", async () => {
  for (
    const evidence of [
      { project: { ...project, name: "projects/777" } },
      { project: { ...project, state: "DELETE_REQUESTED" } },
      { project: { ...project, projectId: "../other" } },
      { billing: () => ({ ...billing, billingEnabled: true }) },
      { billing: () => ({ ...billing, billingAccountName: "billingAccounts/closed" }) },
      { billing: () => ({ ...billing, billingAccountName: undefined }) },
      { billing: () => ({ ...billing, billingEnabled: undefined }) },
      { billing: () => ({ ...billing, billingEnabled: "false" }) },
      { billing: () => ({ ...billing, projectId: "another" }) },
      { billing: () => ({ ...billing, name: "projects/other/billingInfo" }) },
      { billing: () => new Response("REDACT_ME", { status: 403 }) },
      { billing: () => new Response("REDACT_ME") },
      {
        billing: () => {
          throw Error("REDACT_ME");
        },
      },
      { metadata: { ...keyMetadata, name: "projects/other/locations/global/keys/wrong" } },
      { metadata: { ...keyMetadata, restrictions: {} } },
      {
        metadata: {
          ...keyMetadata,
          serviceAccountEmail: "eval@other-project.iam.gserviceaccount.com",
        },
      },
      { metadata: { ...keyMetadata, deleteTime: "yesterday" } },
      { key: { keyString: "different" } },
      { key: {} },
    ]
  ) {
    const result = await mockGoogle(evidence);
    assert(
      !result.send && result.calls.generation === 0 && !result.receipt.length,
      "block before sending",
    );
    assert(!String(result.error).includes("REDACT_ME"), "redact verifier errors");
    if (!evidence.key) assert(result.calls.key === 0, "verify billing before retrieving any key");
  }
  for (
    const cred of [{ geminiKey: "" }, { checkToken: "" }, { keyId: "../other" }, {
      projectNumber: "1/2",
    }]
  ) {
    const result = await mockGoogle({}, undefined, { ...evaluation, ...cred });
    assert(
      !result.send && result.calls.project === 0,
      "invalid credentials or resource refused locally",
    );
  }
});

Deno.test("billing changes after preflight or between trials stop the run before the next generation", async () => {
  const base = await sources(here, true);
  for (const limit of [0, 1]) {
    const guard = await mockGoogle(
      { billing: (read) => read > limit + 1 ? { ...billing, billingEnabled: true } : billing },
      () =>
        Promise.resolve(
          Response.json({
            choices: [{ message: { content: "{}" } }],
            usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
          }),
        ),
    );
    assert(guard.send, "preflight");
    const rows: Row[] = [];
    let stopped = false;
    try {
      await pilot(base, base, guard.send, (row) => {
        rows.push(row);
        return Promise.resolve();
      }, ["coach"]);
    } catch {
      stopped = true;
    }
    assert(
      stopped && guard.calls.generation === limit && guard.calls.billing === limit + 2 &&
        rows.at(-1)?.failureStage === "transport",
      "no generation after changed billing",
    );
  }
});

Deno.test("quota exhaustion is terminal and cannot use another key, service or retry", async () => {
  const guard = await mockGoogle(
    {},
    () => Promise.resolve(Response.json({ error: "REDACT_ME" }, { status: 429 })),
  );
  assert(guard.send, "preflight");
  const { row } = await firstFailure(guard.send);
  assert(
    row.httpStatus === 429 && guard.calls.generation === 1 && guard.calls.billing === 2,
    "quota stop",
  );
});

Deno.test("the free receipt records and stops on invalid or truncated handler output", async () => {
  for (const outcome of ["ok", "truncated", "invalid", "contract_invalid", "NOT_MEASURED"]) {
    const row: Row = { feature: "doctor", id: "strong-01", arm: "A", outcome, elapsedMs: 1 };
    const rows: Row[] = [];
    let stopped = false;
    try {
      await recordFree(row, (r) => {
        rows.push(r);
        return Promise.resolve();
      });
    } catch {
      stopped = true;
    }
    assert(stopped === (outcome !== "ok") && rows[0] === row, "record before stopping");
  }
});
Deno.test("the free runner retains the first rejected handler result and sends nothing further", async () => {
  const base = await sources(here, true);
  const guard = await mockGoogle({}, () =>
    Promise.resolve(Response.json({
      choices: [{
        message: {
          tool_calls: [{ function: { name: "submit_ai_doctor_review", arguments: "{}" } }],
        },
        finish_reason: "stop",
      }],
      usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
    })));
  assert(guard.send, "preflight");
  let stopped = false;
  try {
    await pilot(base, base, guard.send, (row) => recordFree(row, guard.append), liveFeatures);
  } catch {
    stopped = true;
  }
  const last = guard.receipt.at(-1) as Row;
  assert(
    stopped && guard.calls.generation === 1 && guard.receipt.length === 3 &&
      last.outcome === "contract_invalid" && last.feature === "doctor",
    "stop and retain the invalid first result",
  );
});
Deno.test("free transport checks every synthetic generation, with no Q&A or gateway", async () => {
  const base = await sources(here, true);
  const endpoints: string[] = [];
  const stub: typeof fetch = (input, init) => {
    endpoints.push(input instanceof Request ? input.url : String(input));
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : {};
    const message = Array.isArray(body.tools)
      ? { tool_calls: [{ function: { name: "submit_ai_doctor_review", arguments: "{}" } }] }
      : { content: "{}" };
    return Promise.resolve(
      Response.json({
        model: body.model ?? "gemini",
        choices: [{ message, finish_reason: "stop" }],
        usage: { prompt_tokens: 512, completion_tokens: 24, total_tokens: 536 },
      }),
    );
  };
  const guard = await mockGoogle({}, stub);
  assert(guard.send, "free preflight");
  const rows: Row[] = [];
  await pilot(base, candidateDir ? await sources(candidateDir, false) : base, guard.send, (row) => {
    rows.push(row);
    return Promise.resolve();
  }, liveFeatures);
  assert(
    rows.length === 27 && !rows.some((r) => r.feature === "catalog"),
    "27 simulated trials and no Q&A trial",
  );
  assert(endpoints.length === 27 && !endpoints.includes(gateway), "no gateway request");
  assert(endpoints.every((u) => u === direct), "every request goes direct to Google");
  assert(
    guard.calls.billing === 28 && guard.calls.key === 1 && guard.calls.project === 1,
    "preflight and 27 fresh reads",
  );
  assert(
    guard.receipt.length === 28 &&
      guard.receipt.slice(1).every((r) => (r as { reserved: number }).reserved === 0),
    "reserve zero for each",
  );
  assert(!JSON.stringify(guard.receipt).includes("credential"), "credential-free receipt");
  for (const feature of ["doctor", "coach", "catalog"] as const) {
    let blocked = false;
    try {
      await guard.send(direct, {}, new AbortController().signal, {
        id: "extra",
        feature,
        arm: "A",
      });
    } catch {
      blocked = true;
    }
    assert(blocked && guard.calls.generation === 27, "no extra or catalog call");
  }
});
const reply: Send = (endpoint, body, _signal, { id, arm, feature }) => {
  assert(endpoint === (feature === "catalog" ? gateway : direct), "endpoint");
  assert(Array.isArray(body.messages) && body.messages.length === 2, "messages");
  if (feature === "doctor") {
    assert(!!body.tool_choice && body.max_tokens === 8192, "tool and ceiling");
    assert(body.reasoning_effort === (arm === "C" ? "medium" : undefined), "Doctor thinking");
  }
  if (feature === "coach") {
    assert(
      body.model === (arm === "C" ? "gemini-3.5-flash-lite" : "gemini-2.5-flash"),
      "Coach route",
    );
    if (id === "blank-image") {
      assert(JSON.stringify(body.messages).includes("data:image/png;base64,"), "image");
    }
    if (id === "two-tents") {
      const context = body.messages[1].content.at(-1).text;
      assert(context.includes("Tent B") && context.includes("58"), "second tent reading");
      if (candidateDir && arm !== "A") {
        assert(context.includes('SNAPSHOT_SCOPE: {"tent":"T2"'), "scope bound to second tent");
      }
    }
  }
  if (feature === "catalog") {
    assert(
      body.max_tokens === 256 &&
        body.model === (arm === "C" ? "google/gemini-3.1-flash-lite" : "google/gemini-2.5-flash"),
      "catalog settings",
    );
  }
  const message = feature === "doctor"
    ? { tool_calls: [{ function: { name: "submit_ai_doctor_review", arguments: "{}" } }] }
    : { content: feature === "coach" ? "{}" : "unknown" };
  return Promise.resolve(
    Response.json({
      model: body.model,
      choices: [{ message, finish_reason: "stop" }],
      usage: {
        prompt_tokens: 512,
        completion_tokens: 24,
        total_tokens: 544,
        completion_tokens_details: { reasoning_tokens: 8 },
      },
    }),
  );
};
Deno.test("pilot drives all real synthetic handler paths with fake replies and restores fetch", async () => {
  const base = await sources(here, true);
  const candidate = candidateDir ? await sources(candidateDir, false) : {
    ...base,
    task: (slug: string, q: string) =>
      slug === "oreoz" ? { answer: "Template answer" } : base.task(slug, q),
  };
  const orig = globalThis.fetch;
  const rows: Row[] = [];
  await pilot(base, candidate, reply, (row) => {
    rows.push(row);
    return Promise.resolve();
  });
  assert(rows.length === 36 && new Set(rows.map((r) => r.arm + r.id)).size === 36, "36 trials");
  assert(rows.map((r) => r.arm).join("") === "ABCBCACAB".repeat(4), "balanced trial order");
  assert(
    rows.filter((r) => r.feature === "doctor" && r.outcome === "contract_invalid").length === 18,
    "Doctor rejects invalid",
  );
  assert(
    rows.filter((r) => r.feature === "coach" && r.outcome === "invalid").length === 9,
    "Coach rejects invalid",
  );
  assert(
    rows.filter((r) => r.feature === "catalog" && (r.outcome === "ok" || r.outcome === "template"))
      .length === 9,
    "Q&A",
  );
  assert(rows.some((r) => r.outcome === "template" && !r.request), "no token spend for templates");
  assert(
    rows.every((r) =>
      !r.request || (r.request.reasoning === 8 && r.request.output === 24 &&
        r.request.total === 544 && r.request.combinedOutput === 32)
    ),
    "visible, reasoning and combined counts stay distinct",
  );
  assert(globalThis.fetch === orig, "restores fetch");
});
Deno.test("synthetic Coach success returns a low-confidence view for an uninformative photo", async () => {
  const base = await sources(here, true);
  const candidate = candidateDir ? await sources(candidateDir, false) : base;
  const summary = "No plant detail is visible.";
  const data = {
    summary,
    likely_issue: null,
    risk_level: "unknown",
    evidence: [],
    possible_causes: [],
    recommended_actions: ["Add another observation."],
    do_not_do: [],
    follow_up_24h: "Check again.",
    follow_up_3_day: "Keep notes.",
  };
  let views = 0;
  await pilot(base, candidate, (url, body, signal, trial) => {
    if (trial.id !== "blank-image") return reply(url, body, signal, trial);
    const value = trial.arm === "A" || !candidateDir
      ? { analysis: { ...data, confidence: "low" } }
      : {
        ...data,
        confidence: 0.3,
        checks_24h: [],
        checks_3_day: [],
        missing_information: ["A clear image is needed."],
        suggested_actions: [],
      };
    return Promise.resolve(
      Response.json({
        choices: [{ message: { content: JSON.stringify(value) }, finish_reason: "stop" }],
        usage: { prompt_tokens: 200, completion_tokens: 128, total_tokens: 328 },
      }),
    );
  }, (row) => {
    if (row.id === "blank-image") {
      const view = row.result as {
        analysis: { confidence: string };
        diagnosis?: { missingInformation: string[] };
      };
      assert(row.outcome === "ok" && view.analysis.confidence === "low", "photo result");
      if (candidateDir && row.arm !== "A") {
        assert(view.diagnosis?.missingInformation.length === 1, "canonical diagnosis");
      }
      views++;
    }
    return Promise.resolve();
  });
  assert(views === 3, "all arms validated");
});
Deno.test("missing usage aborts on first attempt without retries", async () => {
  const src = await sources(here, true);
  const rows: Row[] = [];
  let calls = 0, stopped = false;
  try {
    await pilot(src, src, () => {
      calls++;
      return Promise.resolve(Response.json({ unexpected: "REDACT_ME" }));
    }, (row) => {
      rows.push(row);
      return Promise.resolve();
    });
  } catch {
    stopped = true;
  }
  assert(calls === 1 && stopped, "fail closed");
  assert(
    rows.length === 1 && rows[0].failureStage === "usage" && rows[0].httpStatus === 200 &&
      rows[0].request?.model === "gemini-3-flash-preview" && rows[0].request.total === null &&
      !JSON.stringify(rows).includes("REDACT_ME"),
    "sanitized failure",
  );
});
Deno.test("catalog enforces UTF-8 request and streamed response byte limits", async () => {
  const base = await sources(here, true);
  for (const step of ["request", "response"]) {
    let catalogCalls = 0, stopped = false;
    const rows: Row[] = [];
    const src = step === "request"
      ? {
        ...base,
        task: () => ({
          messages: ["é".repeat(4100)],
          resolve: () => ({ ok: true as const, answer: "unexpected" }),
        }),
      }
      : base;
    try {
      await pilot(src, src, (_url, _body, _signal, trial) => {
        if (trial.feature !== "catalog") {
          return Promise.resolve(
            Response.json({
              choices: [],
              usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
            }),
          );
        }
        catalogCalls++;
        const json = JSON.stringify({
          usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
          choices: [{ message: { content: "unknown" } }],
        });
        return Promise.resolve(new Response(json.padEnd(16385)));
      }, (row) => {
        rows.push(row);
        return Promise.resolve();
      });
    } catch {
      stopped = true;
    }
    assert(
      stopped && rows.at(-1)?.failureStage === step &&
        catalogCalls === (step === "request" ? 0 : 1),
      "bound " + step,
    );
    const meta = rows.at(-1)?.request;
    assert(meta && meta.input === null && meta.total === null, "keep attempt without usage");
    if (step === "request") {
      assert(meta.requestBytes > 8192 && meta.providerMs === null, "rejected before send");
    } else {
      assert(meta.providerMs !== null && meta.providerMs >= 0, "response was attempted");
    }
  }
});

async function firstFailure(send: Send, feature: "doctor" | "coach" = "doctor") {
  const src = await sources(here, true);
  const rows: Row[] = [];
  let calls = 0, stopped = false;
  const before = globalThis.fetch;
  try {
    await pilot(src, src, (...args) => {
      calls++;
      return send(...args);
    }, (row) => {
      rows.push(row);
      return Promise.resolve();
    }, [feature]);
  } catch {
    stopped = true;
  }
  assert(stopped && calls === 1 && rows.length === 1, "stop on the first failed trial");
  const [row] = rows;
  assert(globalThis.fetch === before && row.outcome === "NOT_MEASURED", "fail closed");
  assert(!("result" in row) && !JSON.stringify(row).includes("REDACT_ME"), "redact failure");
  assert(
    row.request && row.request.requestBytes > 0 && row.request.providerMs !== null &&
      row.request.providerMs >= 0,
    "keep request timing and size",
  );
  return { row, request: row.request };
}

Deno.test("combined output at the cap passes even when the prompt exceeds it", async () => {
  const src = await sources(here, true);
  const rows: Row[] = [];
  await pilot(src, src, (_url, body) => {
    const cap = Number(body.max_tokens);
    return Promise.resolve(Response.json({
      choices: [{ message: { content: "{}" }, finish_reason: "length" }],
      usage: {
        prompt_tokens: 9000,
        completion_tokens: 12,
        total_tokens: 9000 + cap,
        prompt_tokens_details: { cached_tokens: 20 },
        completion_tokens_details: { reasoning_tokens: cap - 12 },
      },
    }));
  }, (row) => {
    rows.push(row);
    return Promise.resolve();
  }, ["coach"]);
  assert(
    rows.length === 9 &&
      rows.every((r) =>
        r.request && r.request.combinedOutput === r.request.maxTokens &&
        r.request.cached === 20 && r.outcome === "truncated" && !("result" in r)
      ),
    "include thinking once and do not subtract cached input twice",
  );
  assert(rows.some((r) => r.request?.combinedOutput === 2048), "short next-steps arm");
});

Deno.test("unitemized thinking over the Doctor or Coach cap stops after one request", async () => {
  for (const feature of ["doctor", "coach"] as const) {
    const max = feature === "doctor" ? 8192 : 4096;
    const { row, request } = await firstFailure((_url, body) =>
      Promise.resolve(Response.json({
        model: body.model,
        choices: [{ message: { content: "REDACT_ME" }, finish_reason: "stop" }],
        usage: { prompt_tokens: 200, completion_tokens: 1, total_tokens: 200 + max + 1 },
      })), feature);
    assert(row.failureStage === "usage" && row.httpStatus === 200, "detect total overrun");
    assert(
      request.maxTokens === max && request.input === 200 && request.output === 1 &&
        request.total === 200 + max + 1 && request.combinedOutput === max + 1 &&
        request.reasoning === null && request.returnedModel === request.model &&
        request.finishReason === "stop" && request.thinking === "default",
      "preserve valid numeric evidence and labels",
    );
  }
});

Deno.test("missing, invalid or contradictory usage never falls back to visible tokens", async () => {
  for (
    const fields of [
      {},
      { total_tokens: null },
      { total_tokens: "104" },
      { total_tokens: -1 },
      { total_tokens: 104.5 },
      { total_tokens: Number.MAX_SAFE_INTEGER + 1 },
      { total_tokens: 99 },
      { total_tokens: 103 },
      { total_tokens: 104, prompt_tokens_details: { cached_tokens: 101 } },
      { total_tokens: 104, completion_tokens_details: { reasoning_tokens: 5 } },
      { total_tokens: 104, completion_tokens_details: { reasoning_tokens: -1 } },
    ]
  ) {
    const { row } = await firstFailure(() =>
      Promise.resolve(Response.json({
        usage: { prompt_tokens: 100, completion_tokens: 4, ...fields },
      }))
    );
    assert(row.failureStage === "usage" && row.httpStatus === 200, "invalid usage stopped");
  }
});

Deno.test("transport, invalid JSON and HTTP errors preserve only safe request metadata", async () => {
  const lost = await firstFailure(() => Promise.reject(Error("REDACT_ME")));
  assert(
    lost.row.failureStage === "transport" && lost.row.httpStatus === undefined &&
      lost.request.total === null && lost.request.maxTokens === 8192,
    "transport failure",
  );
  const malformed = await firstFailure(() => Promise.resolve(new Response("REDACT_ME")));
  assert(
    malformed.row.failureStage === "response" && malformed.row.httpStatus === 200 &&
      malformed.request.combinedOutput === null,
    "invalid JSON",
  );
  const error = await firstFailure(() =>
    Promise.resolve(Response.json({
      model: "REDACT_ME",
      error: { message: "REDACT_ME" },
      choices: [{ finish_reason: "REDACT_ME" }],
      usage: { prompt_tokens: 120, completion_tokens: 2, total_tokens: 130 },
    }, { status: 429 }))
  );
  assert(
    error.row.failureStage === "response" && error.row.httpStatus === 429 &&
      error.request.total === 130 && error.request.combinedOutput === 10 &&
      error.request.returnedModel === null && error.request.finishReason === null,
    "retain usage on non-2xx responses without provider text",
  );
});
