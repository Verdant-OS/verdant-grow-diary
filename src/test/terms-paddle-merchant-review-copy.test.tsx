import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";
import { TERMS_PAGE_COPY_LAST_UPDATED } from "@/constants/agreements";
import TermsOfService from "@/pages/TermsOfService";

const HARDWARE_SENTENCE =
  "reads data only. It does not control lights, fans, irrigation or any other connected hardware.";
const LAWFUL_CULTIVATION_BULLET =
  "use the Service to plan, record or support any cultivation that is not lawful where you grow. You are responsible for following the laws that apply to you.";
const AI_PLANT_CHECK_SENTENCE =
  'Verdant offers optional AI-assisted plant-care suggestions (for example "AI Plant Check" and "AI Coach"). Outputs may be inaccurate, incomplete, or outdated. They are informational only, are not professional agricultural or horticultural advice, and never give advice about human health or medical use.';

class TermsPaddleCopyAssertions {
  static visibleText(container: HTMLElement): string {
    return container.textContent ?? "";
  }
}

describe("terms Paddle merchant-review copy", () => {
  it("renders the hardware, lawful-cultivation, and AI Plant Check lines and no visible AI Doctor", () => {
    const view = render(
      <MemoryRouter>
        <TermsOfService />
      </MemoryRouter>,
    );
    const text = TermsPaddleCopyAssertions.visibleText(view.container);
    expect(text).toContain(HARDWARE_SENTENCE);
    expect(text).toContain(LAWFUL_CULTIVATION_BULLET);
    expect(text).toContain(AI_PLANT_CHECK_SENTENCE);
    expect(text).not.toContain("AI Doctor");
    expect(screen.getByText(`Last updated: ${TERMS_PAGE_COPY_LAST_UPDATED}`)).toBeTruthy();
    expect(TERMS_PAGE_COPY_LAST_UPDATED).toBe("December 31, 2026");
    expect(text).not.toContain(
      "does not control any connected hardware without the grower's explicit approval.",
    );
  });
});
