import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "@/lib/react-router-compat";
import CultivarPage from "@/pages/CultivarPage";
import { VERDANT_CULTIVARS } from "@/constants/verdantCultivars";
import { VERDANT_SITE_ORIGIN } from "@/constants/verdantSeoContent";
import { buildCultivarFaqItems, cultivarDetailRobots } from "@/lib/cultivarDetailSeo";
import { CultivarPageSeoRules } from "@/lib/cultivarPageSeoRules";
import { CultivarVerifiedProfileRules } from "@/lib/cultivarVerifiedProfileRules";
import { STATIC_PUBLIC_SEO_DOCUMENTS } from "@/lib/build/staticPublicSeoDocuments";
import {
  CULTIVAR_SOURCES,
  getCultivarGuideSections,
  getCultivarSources,
  VERDANT_CULTIVARS as LIBRARY,
} from "@/constants/strainReferenceLibrary";
import {
  buildCultivarDatabaseSeedPayload,
  cultivarSeedPayloadToSnapshot,
} from "@/lib/cultivarDatabaseSeedPayloadRules";
import { mapCultivarDatabaseSnapshot } from "@/lib/cultivarDatabaseReadModel";

const SITEMAP = readFileSync(resolve(__dirname, "../../public/sitemap.xml"), "utf8");
const LOC = `${VERDANT_SITE_ORIGIN}/cultivars/sour-diesel`;

afterEach(cleanup);

describe("sour-diesel verified indexed profile", () => {
  const profile = VERDANT_CULTIVARS.find((item) => item.slug === "sour-diesel");

  it("stays first in the library and is the only verified, indexed cultivar", () => {
    expect(profile).toBeDefined();
    expect(VERDANT_CULTIVARS[0]?.slug).toBe("sour-diesel");
    expect(profile?.verificationStatus).toBe("verified");
    expect(profile?.dataOrigin).toBe("editorial");
    expect(profile?.guideVersion).toBe(2);
    expect(profile?.lastVerifiedAt.slice(0, 10)).toBe("2026-12-04");
    expect(profile?.datePublished).toBe("2026-07-22");
    expect(profile?.dateModified).toBe("2026-12-04");
    expect(cultivarDetailRobots(profile!.verificationStatus)).toBe("index, follow");
    expect(CultivarPageSeoRules.title(profile!)).toBe(
      "Sour Diesel Strain: Origin, Clone vs Seed, Lineage | Verdant",
    );
    expect(SITEMAP).toContain(`<loc>${LOC}</loc>`);
    expect(STATIC_PUBLIC_SEO_DOCUMENTS.some((document) => document.path === "/cultivars/sour-diesel")).toBe(
      true,
    );
    for (const other of VERDANT_CULTIVARS.filter((item) => item.slug !== "sour-diesel")) {
      expect(other.verificationStatus).toBe("sample");
      expect(SITEMAP).not.toContain(`<loc>${VERDANT_SITE_ORIGIN}/cultivars/${other.slug}</loc>`);
    }
  });

  it("renders FAQ text that matches FAQPage JSON-LD and nofollows the named external sources", () => {
    render(
      <MemoryRouter initialEntries={["/cultivars/sour-diesel"]}>
        <Routes>
          <Route path="/cultivars/:slug" element={<CultivarPage />} />
        </Routes>
      </MemoryRouter>,
    );

    const visible = screen.getAllByTestId("cultivar-faq-item").map((node) => ({
      question: node.querySelector("dt")?.textContent,
      answer: node.querySelector("dd")?.textContent,
    }));
    const faqItems = buildCultivarFaqItems(profile!);
    expect(visible).toEqual(faqItems.map((item) => ({ question: item.question, answer: item.answer })));

    const script = document.head.querySelector('script[data-page-ldjson="cultivar-sour-diesel-faq"]');
    const jsonLd = JSON.parse(script?.textContent ?? "{}") as {
      mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }>;
    };
    expect(jsonLd.mainEntity.map((item) => ({ question: item.name, answer: item.acceptedAnswer.text }))).toEqual(
      visible,
    );

    expect(screen.getByTestId("cultivar-signup-cta")).toHaveAttribute(
      "href",
      CultivarVerifiedProfileRules.diaryCta(profile!).href,
    );
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe(
      "index, follow",
    );

    const katsu = getCultivarSources(profile!).find((source) => source.key === "sd-katsu");
    expect(katsu?.linkPolicy).toBe("nofollow");
    const unlinked = getCultivarSources(profile!).filter((source) => source.linkPolicy === "unlinked");
    expect(unlinked.map((source) => source.publisher).sort()).toEqual([
      "Barney's Farm",
      "Humboldt Seed Organization",
      "Royal Queen Seeds",
    ]);
    expect(unlinked.every((source) => source.url?.startsWith("https://"))).toBe(true);
    expect(unlinked.some((source) => source.url?.includes("verdantgrowdiary.com"))).toBe(false);
    expect(screen.getByText(/Reported flower window: About 10–12 weeks/)).toBeInTheDocument();
    expect(screen.queryByText(/no finished home harvest/)).toBeNull();
  });

  it("gives the version-2 guide and claims new ids and round-trips the editorial columns", () => {
    const payload = buildCultivarDatabaseSeedPayload({
      profiles: LIBRARY,
      sources: CULTIVAR_SOURCES,
      sectionsFor: getCultivarGuideSections,
    });
    const sour = payload.cultivars.find((row) => row.slug === "sour-diesel");
    expect(sour?.guide.id).toBe("55000000-0000-4000-8000-000000000902");
    expect(sour?.guide.version).toBe(2);
    const claimIds = sour?.claims.map((claim) => claim.id) ?? [];
    expect(new Set(claimIds).size).toBe(claimIds.length);
    expect(claimIds).not.toContain("56000000-0000-4000-8000-000000000103");
    expect(claimIds).toContain("56000000-0000-4000-8000-000000100103");

    const v1 = readFileSync(
      resolve(__dirname, "../../supabase/migrations/20260722203000_strain_reference_library_v1.sql"),
      "utf8",
    );
    const v11 = readFileSync(
      resolve(
        __dirname,
        "../../supabase/migrations/20261001160000_strain_reference_library_v1_1_parity.sql",
      ),
      "utf8",
    );
    const migration = readFileSync(
      resolve(
        __dirname,
        "../../supabase/migrations/20261205040000_sour_diesel_verified_profile_parity.sql",
      ),
      "utf8",
    );
    expect(v11).toContain("55000000-0000-4000-8000-000000000009");
    expect(migration).toContain(sour!.guide.id);
    expect(migration).not.toContain("55000000-0000-4000-8000-000000000009");
    for (const id of claimIds) {
      expect(v1.includes(id) || v11.includes(id)).toBe(false);
    }
    const writes = migration.slice(migration.lastIndexOf("$verdant_cultivar_payload$::jsonb"));
    expect(writes).toContain("cv.slug = 'sour-diesel'");
    expect(writes).toContain("c->>'slug' = 'sour-diesel'");
    expect(writes).toContain("s->>'source_key' like 'sd-%'");
    expect(writes).toContain("insertable");

    const mapped = mapCultivarDatabaseSnapshot(cultivarSeedPayloadToSnapshot(payload));
    const roundTrip = mapped.catalog.profiles.find((item) => item.slug === "sour-diesel");
    expect(roundTrip?.seoTitle).toBe(
      "Sour Diesel Strain: Origin, Clone vs Seed, Lineage | Verdant",
    );
    expect(roundTrip?.metaDescription?.length).toBeGreaterThan(0);
    expect(roundTrip?.lineageClaims.length).toBeGreaterThan(0);
    const unlinkedSource = mapped.catalog.sources.find((source) => source.key === "sd-rqs-unlinked");
    expect(unlinkedSource?.url).toBe(
      "https://www.royalqueenseeds.com/us/feminized-cannabis-seeds/185-sour-diesel.html",
    );
    expect(unlinkedSource?.linkPolicy).toBe("unlinked");
    expect(mapped.issues.filter((issue) => issue.slug === "sour-diesel")).toEqual([]);
  });
});
