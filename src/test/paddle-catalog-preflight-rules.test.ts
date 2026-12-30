/**
 * The Paddle catalog preflight follows the release rules: Pro and the credit
 * packs must be for sale, the retired Founder price must not be, and Craft may
 * be absent in live. It also has to read Paddle's own response shape.
 */
import { describe, expect, it } from "vitest";
import {
  checkPaddlePrice,
  paddlePriceExpectation,
  type PaddleCatalogPrice,
} from "@/lib/paddleCatalogPreflightRules";
import { PAID_PLAN_IDS } from "@/lib/paidPlanAllowlist";
import { readPaddleCatalogPrices } from "../../scripts/lib/paddleCatalogPrices";
import {
  classifyFailure,
  decideVerdict,
  parseVerifierReport,
  renderComment,
} from "../../scripts/render-paddle-craft-preflight-comment.mjs";

const price = (externalId: string | null, status: string, id = "pri_a"): PaddleCatalogPrice => ({
  id,
  status,
  externalId,
});

describe("what each paid id must look like in Paddle", () => {
  it("requires every id to be active except the documented exceptions", () => {
    const expected = (env: "sandbox" | "live") =>
      Object.fromEntries(PAID_PLAN_IDS.map((id) => [id, paddlePriceExpectation(env, id)]));
    const sold = {
      pro_monthly: "active",
      pro_annual: "active",
      credit_pack_50: "active",
      credit_pack_150: "active",
      founder_lifetime: "retired",
    };
    expect(expected("sandbox")).toEqual({
      ...sold,
      craft_monthly: "active",
      craft_annual: "active",
    });
    expect(expected("live")).toEqual({
      ...sold,
      craft_monthly: "not_sold_yet",
      craft_annual: "not_sold_yet",
    });
    expect(paddlePriceExpectation("live", "a_new_plan")).toBe("active");
    expect(paddlePriceExpectation("live", "toString")).toBe("active");
  });

  it.each(["sandbox", "live"] as const)("wants the Founder price archived in %s", (env) => {
    const check = (...rows: PaddleCatalogPrice[]) =>
      checkPaddlePrice(env, "founder_lifetime", rows);
    expect(check(price("founder_lifetime", "archived")).status).toBe("pass");
    expect(check(price("pro_monthly", "active")).status).toBe("pass");
    expect(
      check(price("founder_lifetime", "archived"), price("founder_lifetime", "active", "pri_b")),
    ).toMatchObject({ status: "fail", cause: { kind: "still_active" } });
  });

  it("fails a plan on sale whose price is missing or archived", () => {
    expect(checkPaddlePrice("live", "pro_monthly", [])).toMatchObject({
      status: "fail",
      cause: { kind: "missing" },
    });
    expect(
      checkPaddlePrice("live", "pro_monthly", [price("pro_monthly", "archived")]),
    ).toMatchObject({ status: "fail", cause: { kind: "inactive" } });
    expect(checkPaddlePrice("live", "pro_monthly", [price("pro_monthly", "active")]).status).toBe(
      "pass",
    );
  });

  it("lets Craft be absent in live, not in sandbox", () => {
    expect(checkPaddlePrice("live", "craft_monthly", []).status).toBe("pass");
    expect(checkPaddlePrice("sandbox", "craft_monthly", []).status).toBe("fail");
  });
});

describe("reading Paddle's price list", () => {
  const read = async (pages: Array<{ status?: number; body: unknown }>) => {
    const urls: URL[] = [];
    const result = await readPaddleCatalogPrices({
      baseUrl: "https://api.paddle.com",
      apiKey: "test-key",
      fetchImpl: (async (url: string) => {
        urls.push(new URL(url));
        const next = pages[Math.min(urls.length, pages.length) - 1];
        return new Response(JSON.stringify(next.body), { status: next.status ?? 200 });
      }) as unknown as typeof fetch,
    });
    return { result, urls };
  };
  const page = (rows: unknown[], hasMore: boolean) => ({
    body: { data: rows, meta: { pagination: { has_more: hasMore } } },
  });
  const row = (id: string, externalId: string | null, status = "active") => ({
    id,
    status,
    import_meta: externalId === null ? null : { external_id: externalId },
  });

  it("reads import_meta.external_id across pages, active and archived", async () => {
    const { result, urls } = await read([
      page([row("pri_1", "pro_monthly"), row("pri_2", null)], true),
      page([row("pri_3", "founder_lifetime", "archived")], false),
    ]);
    expect(result).toEqual({
      ok: true,
      prices: [
        price("pro_monthly", "active", "pri_1"),
        price(null, "active", "pri_2"),
        price("founder_lifetime", "archived", "pri_3"),
      ],
    });
    expect(urls.map((url) => url.searchParams.get("after"))).toEqual([null, "pri_2"]);
    expect(urls[0].searchParams.get("status")).toBe("active,archived");
    expect(urls[0].searchParams.has("external_id")).toBe(false);
  });

  it("never returns a partial list", async () => {
    expect((await read([{ status: 403, body: {} }])).result).toMatchObject({
      ok: false,
      httpStatus: 403,
    });
    expect((await read([{ body: { data: [] } }])).result.ok).toBe(false);
    expect((await read([page([], true)])).result.ok).toBe(false);
    expect((await read([page([row("pri_1", "pro_monthly")], true)])).result.ok).toBe(false);
    expect((await read([page([{ id: "pri_1" }], false)])).result.ok).toBe(false);
  });
});

describe("the preflight comment for a retired price still on sale", () => {
  it("says to archive it, from the report and from the log", () => {
    const parsed = parseVerifierReport({
      rows: [
        {
          env: "live",
          externalId: "founder_lifetime",
          status: "fail",
          cause: { kind: "still_active" },
        },
      ],
      summary: { pass: 0, fail: 1, skip: 0 },
    });
    const verdict = decideVerdict({ rc: 1, parsed, eventName: "schedule" });
    expect(verdict.shouldFail).toBe(true);
    const comment = renderComment({ verdict, parsed, runUrl: undefined, artifactHint: undefined });
    expect(comment).toContain("archive this price in Paddle");
    expect(comment).not.toContain("create the price");

    const check = checkPaddlePrice("live", "founder_lifetime", [
      price("founder_lifetime", "active"),
    ]);
    expect(classifyFailure(check.detail)).toEqual({ kind: "still_active" });
  });
});
