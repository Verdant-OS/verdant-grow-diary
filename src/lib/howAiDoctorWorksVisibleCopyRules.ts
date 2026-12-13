/**
 * Visible-copy fence for the public /how-ai-doctor-works page.
 * The route slug stays. The retired product display name must not render.
 */
export class HowAiDoctorWorksVisibleCopyRules {
  static retiredDisplayNamePattern(): RegExp {
    return /\bAI Doctor\b/i;
  }

  static containsRetiredDisplayName(visibleText: string): boolean {
    return HowAiDoctorWorksVisibleCopyRules.retiredDisplayNamePattern().test(visibleText);
  }
}
