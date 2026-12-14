/**
 * Customer pages keep honest bridge status. EcoWitt testbench copy, mint
 * controls, and the tent bridge-token card stay on the existing operator
 * surface: `?operator=1` plus a server-verified operator role.
 *
 * This is not an entitlement. A paid plan that may mount live sensors does
 * not reveal developer tooling.
 */
import {
  canShowSensorOperatorDiagnostics,
  type SensorOperatorAccessInput,
} from "@/lib/sensorOperatorAccessRules";

export class SensorDevToolingAccess {
  static canShow(input: SensorOperatorAccessInput): boolean {
    return canShowSensorOperatorDiagnostics(input);
  }

  /** Paid and free growers stay on the customer surface. */
  static isCustomerSurface(input: SensorOperatorAccessInput): boolean {
    return !SensorDevToolingAccess.canShow(input);
  }
}
