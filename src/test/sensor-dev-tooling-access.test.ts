import { describe, expect, it } from "vitest";
import { SensorDevToolingAccess } from "@/lib/sensorDevToolingAccess";
import type { OperatorRoleStatus } from "@/lib/sensorOperatorAccessRules";

describe("SensorDevToolingAccess", () => {
  it("shows dev tooling only when operator mode was requested and the role is granted", () => {
    expect(SensorDevToolingAccess.canShow({ requested: true, roleStatus: "granted" })).toBe(true);
    expect(
      SensorDevToolingAccess.isCustomerSurface({ requested: true, roleStatus: "granted" }),
    ).toBe(false);
  });

  it("keeps a granted operator on the customer surface until they request operator mode", () => {
    expect(SensorDevToolingAccess.canShow({ requested: false, roleStatus: "granted" })).toBe(false);
    expect(
      SensorDevToolingAccess.isCustomerSurface({ requested: false, roleStatus: "granted" }),
    ).toBe(true);
  });

  it.each<OperatorRoleStatus>(["loading", "denied", "unauthenticated", "error"])(
    "fails closed for role status %s even when operator mode is requested",
    (roleStatus) => {
      expect(SensorDevToolingAccess.canShow({ requested: true, roleStatus })).toBe(false);
      expect(SensorDevToolingAccess.isCustomerSurface({ requested: true, roleStatus })).toBe(true);
    },
  );

  it("is deterministic", () => {
    const input = { requested: true, roleStatus: "granted" as const };
    expect(Array.from({ length: 20 }, () => SensorDevToolingAccess.canShow(input))).toEqual(
      Array.from({ length: 20 }, () => true),
    );
  });
});
