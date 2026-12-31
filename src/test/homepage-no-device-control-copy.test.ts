/**
 * The homepage trust card says plainly that Verdant does not control equipment.
 *
 * "No device control by default" reads like a setting a grower could switch on, and
 * "does not blindly automate" leaves room for automation that is not blind. Verdant has
 * no device control at all, so neither qualifier belongs in the card.
 */
import { describe, it, expect } from "vitest";
import { VERDANT_TRUST } from "@/constants/verdantPositioningCopy";

describe("Homepage trust card device-control wording", () => {
  it("states no device control, with no qualifier on the promise", () => {
    const deviceControl = VERDANT_TRUST.bullets.filter((b) => /device control/i.test(b));
    expect(deviceControl).toEqual(["No device control"]);
  });

  it("says Verdant does not control equipment, not only that it avoids blind automation", () => {
    expect(VERDANT_TRUST.body).toContain(
      "It does not control lights, fans, irrigation, humidifiers, or other equipment.",
    );
    expect(VERDANT_TRUST.body).not.toMatch(/blindly/i);
  });

  it("never implies control could be switched on or approved", () => {
    const card = [VERDANT_TRUST.heading, VERDANT_TRUST.body, ...VERDANT_TRUST.bullets].join("\n");
    expect(card).not.toMatch(/by default|unless you|without your (explicit )?approval/i);
  });
});
