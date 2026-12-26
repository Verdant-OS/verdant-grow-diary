/**
 * Pure checks for the public homepage merchant-review copy.
 * No clock, no I/O. Callers pass the strings the homepage actually renders.
 */

export const HOMEPAGE_AI_PLANT_CHECK_SENTENCE =
  "AI Plant Check is a cautious plant-care assistant that suggests; the grower decides. It covers plant care only, never human health.";

export const HOMEPAGE_PLANT_TRACKER_SENTENCE =
  "Verdant is a plant tracker and grow room timeline for indoor growers, from vegetables and herbs to legal cannabis, that turns scattered notes and readings into a lasting cultivation record.";

export const HOMEPAGE_SOFTWARE_ONLY_FOOTER =
  "Software only. Verdant does not sell, deliver or broker cannabis, seeds, clones or cultivation equipment.";

const DISPLAY_NAME = "AI Doctor";

export class HomepageMerchantCopy {
  static containsRetiredDisplayName(text: string): boolean {
    return text.includes(DISPLAY_NAME);
  }

  static visibleSurfaceHasRetiredDisplayName(parts: readonly string[]): boolean {
    return parts.some((part) => HomepageMerchantCopy.containsRetiredDisplayName(part));
  }
}
