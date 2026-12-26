/**
 * Fence: #2009 soil-calibration forward repair stays fail-closed and additive.
 *
 * Source-scan is intentional here — the gate is "required contract present /
 * forbidden weakenings and side effects absent" in the additive migration text.
 * @source-scan-justified: migration SQL has no runtime import surface.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const MIGRATION_PATH = resolve(
  process.cwd(),
  "supabase/migrations/20261205060000_soil_moisture_calibrations_forward_repair.sql",
);

const sql = readFileSync(MIGRATION_PATH, "utf8");

function policyBlock(action: "INSERT" | "UPDATE"): string {
  const verb = action === "INSERT" ? "insert" : "update";
  const re = new RegExp(
    `CREATE\\s+POLICY\\s+"Users\\s+${verb}\\s+own\\s+soil\\s+moisture\\s+calibrations"[\\s\\S]*?FOR\\s+${action}[\\s\\S]*?;`,
    "i",
  );
  return sql.match(re)?.[0] ?? "";
}

describe("soil moisture calibrations forward repair migration", () => {
  const insertPolicy = policyBlock("INSERT");
  const updatePolicy = policyBlock("UPDATE");

  it("creates the table idempotently with RLS and no anon grants", () => {
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS public\.soil_moisture_calibrations/);
    expect(sql).toMatch(/ALTER TABLE public\.soil_moisture_calibrations ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/DROP POLICY IF EXISTS "Users view own soil moisture calibrations"/);
    expect(sql).toMatch(/DROP POLICY IF EXISTS "Users insert own soil moisture calibrations"/);
    expect(sql).toMatch(/DROP POLICY IF EXISTS "Users update own soil moisture calibrations"/);
    expect(sql).toMatch(/DROP POLICY IF EXISTS "Users delete own soil moisture calibrations"/);
    expect(sql).not.toMatch(/\bTO anon\b/i);
    expect(sql).not.toMatch(/DISABLE ROW LEVEL SECURITY/i);
  });

  it("reasserts the hardened, table-qualified write policies", () => {
    expect(insertPolicy).toContain("g.id = soil_moisture_calibrations.grow_id");
    expect(insertPolicy).toContain("t.id = soil_moisture_calibrations.tent_id");
    expect(insertPolicy).toContain("t.grow_id = soil_moisture_calibrations.grow_id");
    expect(insertPolicy).toContain("p.id = soil_moisture_calibrations.plant_id");
    expect(insertPolicy).toContain("p.grow_id = soil_moisture_calibrations.grow_id");
    expect(insertPolicy).toContain("p.tent_id = soil_moisture_calibrations.tent_id");
    expect(updatePolicy).toContain("g.id = soil_moisture_calibrations.grow_id");
    expect(updatePolicy).toContain("t.id = soil_moisture_calibrations.tent_id");
    expect(updatePolicy).toContain("t.grow_id = soil_moisture_calibrations.grow_id");
    expect(updatePolicy).toContain("p.id = soil_moisture_calibrations.plant_id");
    expect(updatePolicy).toContain("p.grow_id = soil_moisture_calibrations.grow_id");
    expect(updatePolicy).toContain("p.tent_id = soil_moisture_calibrations.tent_id");
  });

  it("includes the original query indexes and the later covering FK indexes", () => {
    expect(sql).toMatch(/CREATE (UNIQUE )?INDEX IF NOT EXISTS soil_moisture_calibrations_user_grow_tent_idx/);
    expect(sql).toMatch(/CREATE (UNIQUE )?INDEX IF NOT EXISTS soil_moisture_calibrations_plant_idx/);
    expect(sql).toMatch(/CREATE UNIQUE INDEX IF NOT EXISTS soil_moisture_calibrations_active_probe_uidx/);
    expect(sql).toMatch(/CREATE INDEX IF NOT EXISTS soil_moisture_calibrations_grow_id_idx/);
    expect(sql).toMatch(/CREATE INDEX IF NOT EXISTS soil_moisture_calibrations_plant_id_idx/);
    expect(sql).toMatch(/CREATE INDEX IF NOT EXISTS soil_moisture_calibrations_tent_id_idx/);
  });

  it("grants owner CRUD to authenticated and reloads the PostgREST schema cache", () => {
    expect(sql).toMatch(
      /GRANT SELECT, INSERT, UPDATE, DELETE\s+ON TABLE public\.soil_moisture_calibrations TO authenticated/,
    );
    expect(sql).toMatch(
      /GRANT ALL PRIVILEGES\s+ON TABLE public\.soil_moisture_calibrations TO service_role/,
    );
    expect(sql).toMatch(/REVOKE ALL PRIVILEGES ON TABLE public\.soil_moisture_calibrations\s+FROM PUBLIC, anon, authenticated/);
    expect(sql).toMatch(/NOTIFY pgrst, 'reload schema';\s+COMMIT;\s*$/);
  });

  it("runs the repair in one explicit transaction", () => {
    expect(sql).toMatch(/^BEGIN;\s*$/m);
    expect(sql.trimEnd()).toMatch(/COMMIT;\s*$/);
    const beginAt = sql.indexOf("\nBEGIN;\n");
    const commitAt = sql.lastIndexOf("\nCOMMIT;");
    const ddlAt = sql.indexOf("CREATE TABLE IF NOT EXISTS public.soil_moisture_calibrations");
    expect(beginAt).toBeGreaterThan(-1);
    expect(commitAt).toBeGreaterThan(ddlAt);
    expect(beginAt).toBeLessThan(ddlAt);
  });

  it("compares constraint, index, and column-grant definitions instead of names or substrings", () => {
    // Each predicate is the comparison the guard executes. Deleting a guard
    // body removes its predicate, so a message-only leftover cannot pass.
    const predicates = [
      "IF v_shape IS DISTINCT FROM ARRAY[",
      "IF v_names IS DISTINCT FROM ARRAY[",
      "IF v_constraint_defs IS DISTINCT FROM ARRAY[",
      "pg_catalog.pg_get_constraintdef(con.oid, false)",
      "CHECK (((sensor_depth_cm IS NULL) OR ((sensor_depth_cm >= (0)::numeric) AND (sensor_depth_cm <= (1000)::numeric))))",
      "CHECK ((source = ANY (ARRAY[''manual''::text, ''csv''::text, ''demo''::text])))",
      "IF v_index_defs IS DISTINCT FROM ARRAY[",
      "CASE WHEN i.indisunique THEN 'unique' ELSE 'nonunique' END",
      "CASE WHEN i.indisvalid THEN 'valid' ELSE 'invalid' END",
      "CASE WHEN i.indisready THEN 'ready' ELSE 'not_ready' END",
      "CASE WHEN i.indislive THEN 'live' ELSE 'not_live' END",
      "pg_catalog.pg_get_expr(i.indpred, i.indrelid)",
      "pg_catalog.pg_get_indexdef(i.indexrelid)",
      "soil_moisture_calibrations_active_probe_uidx|unique|valid|ready|live|is_active|CREATE UNIQUE INDEX soil_moisture_calibrations_active_probe_uidx",
      "owner_role.rolname IS DISTINCT FROM 'postgres'",
      "refused unexpected relation owner",
      "IF v_policy_names IS DISTINCT FROM ARRAY[",
      "IF v_browser_grants IS DISTINCT FROM ARRAY[",
      "role.rolname IS DISTINCT FROM 'service_role'",
      "acl.grantor IS DISTINCT FROM c.relowner",
      "acl.is_grantable",
      "refused unexpected grantor or grant option",
      "AND a.attacl IS NOT NULL",
      "refused unexpected column grants",
    ];
    for (const predicate of predicates) {
      expect(sql.includes(predicate), predicate).toBe(true);
    }
    expect(sql).not.toContain("v_definitions !~");
    expect(sql).not.toContain("array_agg(ci.relname ORDER BY ci.relname)");
  });

  it("fails closed on unexpected shape and does not rewrite history or mutate sensor paths", () => {
    expect(sql).toMatch(/refused unexpected column shape/);
    expect(sql).toMatch(/refused unexpected constraints/);
    expect(sql).toMatch(/refused noncanonical constraints/);
    expect(sql).toMatch(/refused unexpected indexes/);
    expect(sql).toMatch(/refused unexpected policies/);
    expect(sql).toMatch(/refused unexpected browser grants/);
    expect(sql).toMatch(/refused unexpected relation owner/);
    expect(sql).toMatch(/refused unexpected grantor or grant option/);
    expect(sql).not.toMatch(/INSERT INTO supabase_migrations\.schema_migrations/);
    expect(sql).not.toMatch(
      /\b(INSERT\s+INTO|UPDATE|DELETE\s+FROM|ALTER\s+TABLE)\s+public\.(sensor_readings|alerts|action_queue|pheno_crosses|pheno_reversals)\b/i,
    );
    expect(sql).not.toMatch(
      /CREATE\s+FUNCTION|CREATE\s+EXTENSION|\bcron\b|execute_device|setpoint_write|irrigation_control|light_control|fan_control/i,
    );
  });
});
