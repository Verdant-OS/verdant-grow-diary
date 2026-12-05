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
    expect(sql.trimEnd()).toMatch(/NOTIFY pgrst, 'reload schema';$/);
  });

  it("fails closed on unexpected shape and does not rewrite history or mutate sensor paths", () => {
    expect(sql).toMatch(/refused unexpected column shape/);
    expect(sql).toMatch(/refused unexpected constraints/);
    expect(sql).toMatch(/refused unexpected indexes/);
    expect(sql).toMatch(/refused unexpected policies/);
    expect(sql).not.toMatch(/INSERT INTO supabase_migrations\.schema_migrations/);
    expect(sql).not.toMatch(
      /\b(INSERT\s+INTO|UPDATE|DELETE\s+FROM|ALTER\s+TABLE)\s+public\.(sensor_readings|alerts|action_queue|pheno_crosses|pheno_reversals)\b/i,
    );
    expect(sql).not.toMatch(
      /CREATE\s+FUNCTION|CREATE\s+EXTENSION|\bcron\b|execute_device|setpoint_write|irrigation_control|light_control|fan_control/i,
    );
  });
});
