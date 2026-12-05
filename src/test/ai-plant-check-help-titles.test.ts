import { describe, expect, it } from "vitest";
import { AiPlantCheckDisplayCopy } from "@/constants/aiPlantCheckDisplayCopy";
import { HelpCenterContent } from "@/lib/helpCenterContent";

describe("help center AI Plant Check titles", () => {
  it("pins the /help home description to the plant-check display name", () => {
    const description = HelpCenterContent.homeDescription();
    expect(description).toContain(AiPlantCheckDisplayCopy.productName());
    expect(description).not.toContain("AI Doctor");
    expect(description).toBe(
      "Short answers about logging, sensors, AI Plant Check, plans, and your account. Contact support from this page.",
    );
  });

  it("pins the ai-doctor hub title to AI Plant Check and keeps the slug", () => {
    const hub = HelpCenterContent.sectionBySlug("ai-doctor");
    expect(hub).not.toBeNull();
    expect(hub?.slug).toBe("ai-doctor");
    expect(hub?.path).toBe("/help/ai-doctor");
    expect(hub?.title).toBe(AiPlantCheckDisplayCopy.productName());
    expect(hub?.title).toBe("AI Plant Check");
    expect(hub?.titleTag).toBe("AI Plant Check | Help | Verdant Grow Diary");
  });
});
