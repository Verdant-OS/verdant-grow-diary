import { describe, expect, it } from "vitest";
import { buildOgCardSvg, categoryForPath } from "@/lib/build/ogImageCard";
import { HOW_AI_DOCTOR_WORKS_SEO } from "@/constants/howAiDoctorWorksCopy";

describe("/how-ai-doctor-works social card badge", () => {
  it("labels the generated card AI Plant Check", () => {
    expect(categoryForPath("/how-ai-doctor-works")).toBe("AI Plant Check");
    const svg = buildOgCardSvg({
      title: HOW_AI_DOCTOR_WORKS_SEO.title,
      description: HOW_AI_DOCTOR_WORKS_SEO.description,
      path: "/how-ai-doctor-works",
    });
    expect(svg).toContain(">AI Plant Check<");
    expect(svg).not.toMatch(/\bAI Doctor\b/);
  });
});
