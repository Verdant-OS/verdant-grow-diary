/**
 * Per-profile head and Article fields. Profiles without an editorial title
 * keep the shared cultivar title.
 */
import type { VerdantCultivarProfile } from "@/constants/strainReferenceLibrary";
import { SourDieselVerifiedProfile } from "@/lib/sourDieselVerifiedProfile";

const ARTICLE_IMAGE = "https://verdantgrowdiary.com/brand/verdant-logo-512.png";

export class CultivarPageSeoRules {
  static title(cultivar: VerdantCultivarProfile): string {
    return cultivar.seoTitle ?? `${cultivar.name} Cultivar Grow Guide | Verdant`;
  }

  static description(cultivar: VerdantCultivarProfile): string {
    return (
      cultivar.metaDescription ??
      `${cultivar.name} grow guide: lineage (${cultivar.lineage}), ${cultivar.flowerWeeks} flower, environment ranges by stage, and common issues home growers report.`
    );
  }

  static articleHeadline(cultivar: VerdantCultivarProfile): string {
    return cultivar.articleHeadline ?? `${cultivar.name} Cultivar Grow Guide`;
  }

  static articleDescription(cultivar: VerdantCultivarProfile): string {
    return (
      cultivar.metaDescription ??
      `${cultivar.name} source-backed grow reference: reported lineage (${cultivar.lineage}), ${cultivar.flowerWeeks}, environment context by stage, and common issues home growers report.`
    );
  }

  static datePublished(cultivar: VerdantCultivarProfile): string {
    return cultivar.datePublished ?? cultivar.lastVerifiedAt.slice(0, 10);
  }

  static dateModified(cultivar: VerdantCultivarProfile): string {
    return cultivar.dateModified ?? cultivar.lastVerifiedAt.slice(0, 10);
  }

  static articleImage(): string {
    return ARTICLE_IMAGE;
  }

  static publisherLogo(): string {
    return ARTICLE_IMAGE;
  }

  static citations(cultivar: VerdantCultivarProfile): readonly string[] | undefined {
    return cultivar.slug === "sour-diesel" ? SourDieselVerifiedProfile.citations() : undefined;
  }
}
