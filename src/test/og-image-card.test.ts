import { existsSync } from "node:fs";

import { Resvg } from "@resvg/resvg-js";
import { describe, expect, it } from "vitest";
import {
  buildOgCardSvg,
  categoryForPath,
  ogImageSlugForPath,
  resolveOgCardTextLayout,
  OG_CARD_FOOTER_BASELINE_Y,
  wrapText,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
} from "@/lib/build/ogImageCard";
import { OG_CARD_TEXT_BANDS } from "@/lib/build/ogCardPixelDiff";
import { createOgCardResvgOptions, OG_CARD_FONT_FAMILY } from "@/lib/build/ogCardResvgOptions";
import { STATIC_PUBLIC_SEO_DOCUMENTS } from "@/lib/build/staticPublicSeoDocuments";

describe("ogImageSlugForPath", () => {
  it("returns 'home' for root and rejects non-absolute paths", () => {
    expect(ogImageSlugForPath("/")).toBe("home");
    expect(() => ogImageSlugForPath("welcome")).toThrow();
  });

  it("flattens nested paths with double dashes", () => {
    expect(ogImageSlugForPath("/founder")).toBe("founder");
    expect(ogImageSlugForPath("/guides/grow-stage-care-guide")).toBe(
      "guides--grow-stage-care-guide",
    );
    expect(ogImageSlugForPath("/cultivars/oreoz")).toBe("cultivars--oreoz");
  });

  it("produces unique slugs across all static SEO documents", () => {
    const slugs = STATIC_PUBLIC_SEO_DOCUMENTS.map((doc) => ogImageSlugForPath(doc.path));
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

describe("categoryForPath", () => {
  it("maps route families to human labels", () => {
    expect(categoryForPath("/founder")).toBe("Verdant");
    expect(categoryForPath("/pricing")).toBe("Pricing");
    expect(categoryForPath("/guides/grow-stage-care-guide")).toBe("Grower Guide");
    expect(categoryForPath("/cultivars/oreoz")).toBe("Cultivar Guide");
    expect(categoryForPath("/tools/vpd-calculator")).toBe("Free Tool");
    expect(categoryForPath("/privacy")).toBe("Legal");
  });
});

describe("wrapText", () => {
  it("splits text on word boundaries within budget", () => {
    const lines = wrapText("one two three four five six", 200, 30, 3);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(" ").replace(/…$/, "")).toContain("one two");
  });

  it("ellipsizes when text exceeds line budget", () => {
    const long = Array(60).fill("word").join(" ");
    const lines = wrapText(long, 400, 40, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith("…")).toBe(true);
  });

  it("hard-breaks oversize single words", () => {
    const lines = wrapText("supercalifragilisticexpialidocious", 100, 30, 3);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((line) => line.length <= 100)).toBe(true);
  });
});

describe("buildOgCardSvg", () => {
  it("produces a valid SVG with correct viewport and escaped content", () => {
    const svg = buildOgCardSvg({
      title: 'Grow "smarter" & safer',
      description: "Sensor truth <not> hype",
      path: "/guides/vpd",
    });
    expect(svg).toContain(`width="${OG_IMAGE_WIDTH}"`);
    expect(svg).toContain(`height="${OG_IMAGE_HEIGHT}"`);
    expect(svg).toContain("&quot;smarter&quot;");
    expect(svg).toContain("&amp;");
    expect(svg).toContain("&lt;not&gt;");
    expect(svg).toContain("Grower Guide");
    expect(svg).toContain("verdantgrowdiary.com");
  });

  it("is deterministic for the same input", () => {
    const input = {
      title: "Verdant",
      description: "Plant memory.",
      path: "/welcome",
    };
    expect(buildOgCardSvg(input)).toBe(buildOgCardSvg(input));
  });

  it("renders every static SEO document without throwing", () => {
    for (const doc of STATIC_PUBLIC_SEO_DOCUMENTS) {
      expect(() =>
        buildOgCardSvg({
          title: doc.metadata.title,
          description: doc.metadata.description,
          path: doc.path,
        }),
      ).not.toThrow();
    }
  });

  it.each([
    ["/guides/isolate-male-cannabis-plant", "pollen…"],
    ["/tools/blueprint-targets", "dry…"],
    ["/vpd-chart", "your…"],
    ["/guides/grow-diary-app", "spreadsheets…"],
    ["/guides/oreoz-vs-gelonade-comparison", "sources…"],
  ])("preserves the last whole word before the ellipsis on %s", (path, ending) => {
    const { metadata } = STATIC_PUBLIC_SEO_DOCUMENTS.find((doc) => doc.path === path)!;
    const { descriptionLines } = resolveOgCardTextLayout(metadata);
    const visible = descriptionLines.join(" ");

    expect(visible.endsWith(` ${ending}`)).toBe(true);
    expect(metadata.description.startsWith(visible.slice(0, -1))).toBe(true);
    expect(buildOgCardSvg({ path, ...metadata })).toContain(` ${ending}</tspan>`);
  });

  it("keeps the full description above the footer on every public card", () => {
    for (const { metadata, path } of STATIC_PUBLIC_SEO_DOCUMENTS) {
      const layout = resolveOgCardTextLayout(metadata);
      const lastBaseline =
        layout.descriptionStartY +
        (layout.descriptionLines.length - 1) * layout.descriptionLineHeight;

      expect(OG_CARD_FOOTER_BASELINE_Y - lastBaseline, path).toBeGreaterThanOrEqual(48);
    }
  });

  it("renders both lines under a three-line 72 px title without painting in the footer", () => {
    const input = {
      path: "/hardware-integrations",
      title: "Sensor & Hardware Integrations | Verdant Grow Diary",
      description:
        "Read sensor measurements alongside your grow diary. See the temperature and humidity recorded for each tent.",
    };
    const layout = resolveOgCardTextLayout(input);
    expect(layout.titleFontSize).toBe(72);
    expect(layout.titleLines).toHaveLength(3);
    expect(layout.descriptionLines).toHaveLength(2);

    const render = (description: string) =>
      new Resvg(buildOgCardSvg({ ...input, description }), createOgCardResvgOptions()).render()
        .pixels;
    const withCopy = render(input.description);
    const withoutCopy = render("");
    const footer = OG_CARD_TEXT_BANDS.find((band) => band.name === "footer")!;
    const firstFooterByte = footer.y * OG_IMAGE_WIDTH * 4;

    // The second line must paint above the footer, leaving both footer labels intact.
    const lineTwo = layout.descriptionStartY + layout.descriptionLineHeight;
    const lineStart = (lineTwo - 30) * OG_IMAGE_WIDTH * 4;
    expect(
      withCopy
        .subarray(lineStart, firstFooterByte)
        .equals(withoutCopy.subarray(lineStart, firstFooterByte)),
    ).toBe(false);
    expect(withCopy.subarray(firstFooterByte).equals(withoutCopy.subarray(firstFooterByte))).toBe(
      true,
    );
  });

  it("keeps a three-line title and its description clear of the footer", () => {
    const layout = resolveOgCardTextLayout({
      title:
        "Bud rot (Botrytis) identification: early signs, humidity thresholds, and what not to do in late flower",
      description:
        "How to spot Botrytis before it spreads, which environmental readings actually matter, and the recovery steps that make things worse.",
    });

    expect(layout.titleLines).toHaveLength(3);
    expect(layout.descriptionLines).toHaveLength(2);
    const lastDescriptionBaseline =
      layout.descriptionStartY +
      (layout.descriptionLines.length - 1) * layout.descriptionLineHeight;
    expect(lastDescriptionBaseline).toBeLessThan(OG_CARD_FOOTER_BASELINE_Y - 22);
  });
});

describe("createOgCardResvgOptions", () => {
  it("loads only the three pinned Inter faces and returns fresh option objects", () => {
    const first = createOgCardResvgOptions();
    const second = createOgCardResvgOptions();

    expect(first).not.toBe(second);
    expect(first.font).not.toBe(second.font);
    expect(first.font?.loadSystemFonts).toBe(false);
    expect(first.font?.defaultFontFamily).toBe(OG_CARD_FONT_FAMILY);
    expect(first.font?.sansSerifFamily).toBe(OG_CARD_FONT_FAMILY);
    expect(first.font?.fontFiles).toHaveLength(3);
    expect(first.font?.fontFiles?.every((file) => existsSync(file))).toBe(true);
  });
});
