import { describe, expect, it } from "vitest";
import { SensorDevToolingAccess } from "@/lib/sensorDevToolingAccess";

const TENT = "5a1c6e0f-2b3d-4c5e-8f90-1a2b3c4d5e6f";

describe("SensorDevToolingAccess.canShowTestbench", () => {
  it("mounts only when operator mode and this tent's server gate both allow", () => {
    expect(
      SensorDevToolingAccess.canShowTestbench({
        requested: true,
        roleStatus: "granted",
        serverGateState: "allowed",
        evaluatedTentId: TENT,
        activeTentId: TENT,
      }),
    ).toBe(true);
  });

  it.each(["denied", "loading", "invalid_request", "network_error"])(
    "stays hidden when operator mode is on and the server gate is %s",
    (serverGateState) => {
      expect(
        SensorDevToolingAccess.canShowTestbench({
          requested: true,
          roleStatus: "granted",
          serverGateState,
          evaluatedTentId: TENT,
          activeTentId: TENT,
        }),
      ).toBe(false);
    },
  );

  it("stays hidden when the allow was evaluated for a different tent", () => {
    expect(
      SensorDevToolingAccess.canShowTestbench({
        requested: true,
        roleStatus: "granted",
        serverGateState: "allowed",
        evaluatedTentId: "other-tent",
        activeTentId: TENT,
      }),
    ).toBe(false);
  });

  it("stays hidden when the server allows this tent but the operator role is denied", () => {
    expect(
      SensorDevToolingAccess.canShowTestbench({
        requested: true,
        roleStatus: "denied",
        serverGateState: "allowed",
        evaluatedTentId: TENT,
        activeTentId: TENT,
      }),
    ).toBe(false);
  });
});
