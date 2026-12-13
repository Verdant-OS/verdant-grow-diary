import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import HowAiDoctorWorks from "@/pages/HowAiDoctorWorks";
import { STATIC_PUBLIC_SEO_DOCUMENTS } from "@/lib/build/staticPublicSeoDocuments";
import { HOW_AI_DOCTOR_WORKS_SEO } from "@/constants/howAiDoctorWorksCopy";
import { HowAiDoctorWorksVisibleCopyRules } from "@/lib/howAiDoctorWorksVisibleCopyRules";

const PAGE_TITLE = "How AI Plant Check Works";
const SEO_TITLE = "How AI Plant Check Works | Verdant Grow Diary";
const SEO_DESCRIPTION =
  "See how AI Plant Check uses logs, photos, and source-labeled sensor context for grower-approved decisions.";
const HEALTH_BOUNDARY =
  "AI Plant Check covers plant care only. It never gives advice about people's health.";
const CARE_PLAN_LABEL = "3-day care plan";

function renderPage() {
  return render(
    <MemoryRouter>
      <HowAiDoctorWorks />
    </MemoryRouter>,
  );
}

describe("/how-ai-doctor-works AI Plant Check display copy", () => {
  it("renders the renamed title, health boundary, and 3-day care plan label", () => {
    const { getByRole, getByTestId } = renderPage();

    expect(getByRole("heading", { level: 1 }).textContent).toBe(PAGE_TITLE);
    expect(getByTestId("ai-plant-check-health-boundary").textContent).toBe(HEALTH_BOUNDARY);
    expect(getByTestId("ai-doctor-output-fields").textContent).toContain(CARE_PLAN_LABEL);
    expect(getByTestId("ai-doctor-output-fields").textContent).not.toContain("3-day recovery plan");
    expect(document.title).toBe(SEO_TITLE);
    expect(document.querySelector('meta[name="description"]')?.getAttribute("content")).toBe(
      SEO_DESCRIPTION,
    );
  });

  it("shows no retired AI Doctor display name on this page", () => {
    const { container } = renderPage();
    const visible = container.textContent ?? "";

    expect(visible).not.toMatch(/\bAI Doctor\b/i);
    expect(HowAiDoctorWorksVisibleCopyRules.containsRetiredDisplayName(visible)).toBe(false);
    expect(visible).toContain("AI Plant Check");
  });

  it("pins the prerendered meta title and description to the same display name", () => {
    const documentForPage = STATIC_PUBLIC_SEO_DOCUMENTS.find(
      (entry) => entry.path === "/how-ai-doctor-works",
    );

    expect(documentForPage?.metadata.title).toBe(SEO_TITLE);
    expect(HOW_AI_DOCTOR_WORKS_SEO.description).toBe(SEO_DESCRIPTION);
    expect(documentForPage?.metadata.description).toBe(SEO_DESCRIPTION);
    expect(documentForPage?.metadata.imageAlt).toBe("How Verdant AI Plant Check works");
    expect(documentForPage?.metadata.title).not.toMatch(/\bAI Doctor\b/);
    expect(documentForPage?.metadata.description).not.toMatch(/\bAI Doctor\b/);
  });
});
