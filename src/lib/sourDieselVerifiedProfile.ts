/**
 * Verified Sour Diesel profile (Dec 4, 2026 draft).
 * Facts are copied from that draft. This class does not add claims.
 */
import type {
  CultivarGuideSectionKey,
  CultivarGuideSectionOverlay,
  CultivarReportedTendency,
  CultivarSource,
  ProfileSeed,
} from "@/constants/strainReferenceLibrary";

const CHECKED = "2026-12-04T00:00:00.000Z";
const PUBLISHED = "2026-07-22";

const FAQ: ProfileSeed["editorialFaq"] = [
  {
    question: "Where did Sour Diesel come from?",
    answer:
      "Sour Diesel reportedly came out of 1990s New York, and sources disagree on how. High Times (2016) describes an accidental cross of Chem 91 and an unknown hermaphrodite plant from the Weasel's grow room. The grower known as AJ says seeds from a Chem 91 plant were assumed to be pollinated by a Sensi Seeds strain, and that a random seed from his Diesel line became Sour Diesel. Katsu Seeds, relaying a friend's 2021 account, says it was a deliberate cross. We found no 1990s breeder record or lab pedigree.",
  },
  {
    question: "What is Sour Diesel's lineage?",
    answer:
      "Chem 91 (Chemdog) is named in every account we found, with Super Skunk and Northern Lights lines most often named as the other side. Leafly lists Chemdawg × Super Skunk. Other accounts report a Chem 91 × unknown hermaphrodite cross, a Chem Lights male × Super Skunk, or Chem 91 × Super Skunk and Northern Lights. None is a verified pedigree.",
  },
  {
    question: "Is Sour Diesel sativa or indica?",
    answer:
      "Sources disagree and Verdant does not classify it. Danny Danko called it sativa-dominant in 2005, and Leafly lists it as a hybrid. A 2019 genetics study of 30 dispensary strains found that online sativa/indica labels did not match the genetic groupings, so treat the label as a loose description rather than a measurement.",
  },
  {
    question: "Is East Coast Sour Diesel the same as Sour Diesel?",
    answer:
      "East Coast Sour Diesel (ECSD), AJ's Sour Diesel and the Chaco cut are names reportedly attached to the original clone-only plant. Katsu Seeds says the Chaco cut appears to be the same underlying clone, but adds that whether it is technically distinct depends on who you ask. We found no published genotype comparison of the named cuts.",
  },
  {
    question: "Is NYC Diesel the same as Sour Diesel?",
    answer:
      "Not necessarily. Soma Seeds sells a separate seed line called NYC Diesel, and NugHub (summarizing Leafly) lists its parents as Mexican and Afghani landraces. High Times (2016) also used “NYC Diesel” as a name for AJ's cut, so check which plant a source means.",
  },
  {
    question: "Are there Sour Diesel seeds?",
    answer:
      "The original is described as clone-only. Danny Danko reported in 2005 that seeds of the original mother plant don't exist, and THCFarmer members describe seed versions as outcrosses or inbred lines that vary a lot. THCFarmer tracks 25 seed releases using the name, so a pack labeled Sour Diesel is a different plant from the clone.",
  },
  {
    question: "How long does Sour Diesel take to flower?",
    answer:
      "For the clone, reports range from about 10 to 12 weeks indoors. Danny Danko (2005) gave 70 to 85 days, and THCFarmer members usually run it 10 to 11 weeks. Seed lines can differ, and one Cali Connection plant took 85 days. Treat this as a reported range and judge maturity from your own plant, not from the calendar.",
  },
  {
    question: "Will this Sour Diesel profile predict how my plant turns out?",
    answer:
      "No. It is a starting hypothesis drawn from public sources. Your plant's own logs, stage, medium and observed response stay authoritative, and a reference page never creates an alert, a nutrient or irrigation action, or any guaranteed result.",
  },
];

function source(
  key: string,
  title: string,
  publisher: string,
  url: string,
  sourceType: CultivarSource["sourceType"],
  linkPolicy: CultivarSource["linkPolicy"],
): CultivarSource {
  return {
    key,
    title,
    publisher,
    url,
    sourceType,
    retrievedAt: CHECKED,
    licenseNotes: "Named citation only. Verdant does not copy source marketing text.",
    linkPolicy,
  };
}

function tendency(text: string, evidenceKey: string): CultivarReportedTendency {
  return { text, confidence: "community", evidenceKeys: [evidenceKey] };
}

function overlay(
  summary: string,
  reportedTendencies: readonly CultivarReportedTendency[],
  missingInformation: readonly string[],
): CultivarGuideSectionOverlay {
  return {
    replacesBase: true,
    summary,
    confidence: "community",
    reportedTendencies,
    guidance: [
      {
        text: "Treat every figure on this page as who said it. None of them is averaged, and none is a recipe for your plant.",
        risk: "low",
      },
    ],
    cautions: [
      "The High Times 2016 piece, the Leaf Nation 2023 piece, and the 2005 Danko piece are all by the same writer, so they are not independent confirmations.",
    ],
    missingInformation: [...missingInformation],
  };
}

export class SourDieselVerifiedProfile {
  static citations(): readonly string[] {
    return [
      "https://hightimes.com/grow/25-years-of-chem-dog/",
      "https://dannydanko.wordpress.com/2005/12/25/top-ten-strains-of-2005/",
      "https://leafmagazines.com/profiles/grows-gardens/a-j-sour-diesel-returns-to-new-york/",
      "https://katsuseeds.com/parent-strains/sour-diesel/",
      "https://pmc.ncbi.nlm.nih.gov/articles/PMC7815053/",
      "https://www.icmag.com/threads/420-cup-2005-official-results-yeah.8065/",
      "https://hightimes.com/news/winners-cannabis-cup-illinois-peoples-choice-edition-2020/",
      "https://hightimes.com/grow/25-greatest-strains-of-all-time/",
    ];
  }

  static sources(): readonly CultivarSource[] {
    return [
      source(
        "sd-hightimes-chem-dog-2016",
        "High Times, “25 Years of Chem Dog” (Danny Danko, Sep 7, 2016)",
        "High Times",
        "https://hightimes.com/grow/25-years-of-chem-dog/",
        "horticultural_reference",
        undefined,
      ),
      source(
        "sd-hightimes-25-greatest-2014",
        "High Times, “25 Greatest Strains of All Time” (Oct 9, 2014)",
        "High Times",
        "https://hightimes.com/grow/25-greatest-strains-of-all-time/",
        "horticultural_reference",
        undefined,
      ),
      source(
        "sd-danko-top-ten-2005",
        "Danny Danko, “Top Ten Strains of 2005” (Dec 25, 2005)",
        "Danny Danko",
        "https://dannydanko.wordpress.com/2005/12/25/top-ten-strains-of-2005/",
        "horticultural_reference",
        undefined,
      ),
      source(
        "sd-leaf-nation-2023",
        "Leaf Nation, “A.J. Sour Diesel Returns To New York” (originally in Northeast Leaf, Nov 2023)",
        "Leaf Nation",
        "https://leafmagazines.com/profiles/grows-gardens/a-j-sour-diesel-returns-to-new-york/",
        "grower_report",
        undefined,
      ),
      source(
        "sd-katsu",
        "Katsu Seeds, Sour Diesel parent page (seed company; date not shown)",
        "Katsu Seeds",
        "https://katsuseeds.com/parent-strains/sour-diesel/",
        "breeder",
        "nofollow",
      ),
      source(
        "sd-leafly",
        "Leafly, Sour Diesel strain page (date not shown)",
        "Leafly",
        "https://www.leafly.com/strains/sour-diesel",
        "community",
        undefined,
      ),
      source(
        "sd-leafly-2022",
        "Leafly, Sour Diesel strain highlight (Dec 1, 2022)",
        "Leafly",
        "https://www.leafly.com/news/strains-products/sour-diesel-strain-december-2022-highlight",
        "community",
        undefined,
      ),
      source(
        "sd-thcfarmer",
        "THCFarmer, Sour Diesel hub (grower reports; reviewed Oct 11, 2026)",
        "THCFarmer",
        "https://www.thcfarmer.com/strains/sour-diesel.8/",
        "grower_report",
        "nofollow",
      ),
      source(
        "sd-nughub",
        "NugHub, “NYC Diesel: The Strain Named After Our City” (Oct 23, 2026; dispensary blog)",
        "NugHub",
        "https://nughubny.com/learn/nyc-diesel-the-strain-named-after-our-city/",
        "community",
        "nofollow",
      ),
      source(
        "sd-sourdiesel-com",
        "sourdiesel.com (consumer microsite, updated Oct 3, 2026; summarizes Cannlytics public state lab data)",
        "sourdiesel.com",
        "https://sourdiesel.com/",
        "community",
        "nofollow",
      ),
      source(
        "sd-cannlytics",
        "Cannlytics public cannabis lab results dataset (CC BY 4.0)",
        "Cannlytics",
        "https://huggingface.co/datasets/cannlytics/cannabis_results",
        "laboratory",
        undefined,
      ),
      source(
        "sd-schwabe-2019",
        "Schwabe & McGlaughlin, Journal of Cannabis Research (2019)",
        "Journal of Cannabis Research",
        "https://pmc.ncbi.nlm.nih.gov/articles/PMC7815053/",
        "laboratory",
        undefined,
      ),
      source(
        "sd-canniseur",
        "Canniseur, “Are You Smoking the ‘Real’ Sour Diesel?” (date not shown)",
        "Canniseur",
        "https://www.canniseur.com/culture/are-you-smoking-the-real-sour-diesel/",
        "community",
        undefined,
      ),
      source(
        "sd-onward-2024",
        "Onward Analytics terpene report, Vermont, reported Jan 31, 2024",
        "Onward Analytics",
        "https://static1.squarespace.com/static/625eb5c70bc4c60f9697e844/t/65e60b8c6ed18a1230afee21/1709575052921/20240129-7067-Terpenes.pdf",
        "laboratory",
        "nofollow",
      ),
      source(
        "sd-bia-2025",
        "BIA Diagnostics / Old Growth Vermont certificate of analysis, completed Dec 16, 2025",
        "BIA Diagnostics",
        "https://www.ogvermont.com/s/Sour-Diesel-COAs.pdf",
        "laboratory",
        "nofollow",
      ),
      source(
        "sd-icmag-2005",
        "ICMag, “420 Cup 2005 official results” (Apr 20, 2005)",
        "ICMag",
        "https://www.icmag.com/threads/420-cup-2005-official-results-yeah.8065/",
        "community",
        "nofollow",
      ),
      source(
        "sd-hightimes-illinois-2020",
        "High Times, Cannabis Cup Illinois People’s Choice Edition 2020 winners (Sep 28, 2020)",
        "High Times",
        "https://hightimes.com/news/winners-cannabis-cup-illinois-peoples-choice-edition-2020/",
        "horticultural_reference",
        undefined,
      ),
      source(
        "sd-kgb-2001",
        "Kind Green Buds, 2001 Cannabis Cup recap",
        "Kind Green Buds",
        "https://kindgreenbuds.com/culture/2001-high-times-cannabis-cup/",
        "community",
        "nofollow",
      ),
      source(
        "sd-kgb-2002",
        "Kind Green Buds, 2002 Cannabis Cup recap",
        "Kind Green Buds",
        "https://kindgreenbuds.com/culture/2002-high-times-cannabis-cup/",
        "community",
        "nofollow",
      ),
      source(
        "sd-kgb-2004",
        "Kind Green Buds, 2004 Cannabis Cup recap",
        "Kind Green Buds",
        "https://kindgreenbuds.com/culture/2004-high-times-cannabis-cup/",
        "community",
        "nofollow",
      ),
      source(
        "sd-ccw-2003",
        "cannabiscupwinners.com, 2003 Cannabis Cup results",
        "cannabiscupwinners.com",
        "https://cannabiscupwinners.com/blog/2003/11/25/2003-conspiracy-cannabis-cup/",
        "community",
        "nofollow",
      ),
      source(
        "sd-rqs-unlinked",
        "Royal Queen Seeds Sour Diesel (seed company marketing; product page not linked)",
        "Royal Queen Seeds",
        "https://verdantgrowdiary.com/cultivars/sour-diesel#royal-queen-seeds-not-linked",
        "breeder",
        "unlinked",
      ),
      source(
        "sd-barneys-unlinked",
        "Barney's Farm Sour Diesel (seed company marketing; blog May 21, 2026, not linked)",
        "Barney's Farm",
        "https://verdantgrowdiary.com/cultivars/sour-diesel#barneys-farm-not-linked",
        "breeder",
        "unlinked",
      ),
      source(
        "sd-hso-unlinked",
        "Humboldt Seed Organization Sour Diesel #2 (seed company marketing; product page not linked)",
        "Humboldt Seed Organization",
        "https://verdantgrowdiary.com/cultivars/sour-diesel#humboldt-seed-organization-not-linked",
        "breeder",
        "unlinked",
      ),
    ];
  }

  static seed(): ProfileSeed {
    const keys = this.sources().map((item) => item.key);
    const missing = [
      "No 1990s breeder record, seed catalog or lab pedigree for the original cross.",
      "No published genotype comparison showing that the AJ, Chaco and other named cuts are the same plant.",
      "No peer-reviewed terpene profile of a custody-verified clone. Public lab results are for labeled products.",
      "No controlled study of herm rates, yield or training response. Forum posts are grower reports, not trials.",
    ];
    const sections: Partial<Record<CultivarGuideSectionKey, CultivarGuideSectionOverlay>> = {
      overview: overlay(
        "One clone, several tags. Katsu Seeds says people who held the Chaco, DHK, JP and Hunter Mountain cuts were in many cases probably holding the same ECSD clone under different names. We found no published genotype comparison of these cuts. Danny Danko called it sativa-dominant in 2005 and Leafly lists it as a hybrid. A 2019 study of 30 dispensary strains found that online sativa/indica labels did not match genetic groupings. Verdant does not classify it. THCFarmer tracks 25 seed releases using the name, and a genetics study found wide variation among dispensary samples labeled Sour Diesel.",
        [
          tendency(
            "Katsu Seeds: Chaco, DHK, JP and Hunter Mountain tags were in many cases probably the same ECSD clone under different names.",
            "sd-katsu",
          ),
          tendency("Danny Danko (2005) called it sativa-dominant. Leafly lists it as a hybrid.", "sd-danko-top-ten-2005"),
        ],
        missing,
      ),
      germination: overlay(
        "The sources checked on Dec 4, 2026 do not report a germination method for the original clone. The original is described as clone-only.",
        [
          tendency(
            "Danny Danko wrote in 2005 that the strain is clone-only, meaning seeds of the original mother plant don't exist.",
            "sd-danko-top-ten-2005",
          ),
        ],
        missing,
      ),
      early_growth: overlay(
        "The sources checked on Dec 4, 2026 do not report a separate early-growth recipe. Stretch is reported after the flip.",
        [
          tendency(
            "One THCFarmer diary of monster-cropped hydro clones went from 16 to 37 inches in 13 days after the flip.",
            "sd-thcfarmer",
          ),
        ],
        missing,
      ),
      vegetative: overlay(
        "Danko wrote that a plant flowered at 18 inches “will easily grow to five feet.”",
        [
          tendency(
            "Flowered at 18 inches, the plant will easily grow to five feet (Danko, 2005).",
            "sd-danko-top-ten-2005",
          ),
        ],
        missing,
      ),
      flowering: overlay(
        "For the clone, reports range from about 10 to 12 weeks indoors. Danny Danko (2005) gave 70 to 85 days. Katsu Seeds says about 11 weeks to bring out the full terpene profile of the Chaco cut. THCFarmer members usually run it 10 to 11 weeks, and a grower who kept the ECSD cut for six years harvests at 11 weeks (77 days). sourdiesel.com lists about 8 to 11 weeks. One Cali Connection seed plant took 85 days.",
        [
          tendency("70 to 85 days indoors for the clone (Danko, 2005).", "sd-danko-top-ten-2005"),
          tendency("About 11 weeks for the Chaco cut (Katsu Seeds, citing cut holders).", "sd-katsu"),
          tendency("Members usually run it 10 to 11 weeks (THCFarmer, reviewed Oct 11, 2026).", "sd-thcfarmer"),
          tendency("sourdiesel.com lists about 8 to 11 weeks.", "sd-sourdiesel-com"),
        ],
        missing,
      ),
      environment: overlay(
        "The sources checked on Dec 4, 2026 do not report a temperature, humidity, or VPD recipe. Fungus susceptibility is reported for the Chaco cut.",
        [
          tendency(
            "Katsu describes the Chaco cut as highly susceptible to fungal pathogens and not forgiving.",
            "sd-katsu",
          ),
        ],
        missing,
      ),
      watering: overlay(
        "The sources checked on Dec 4, 2026 do not report a watering volume or interval.",
        [],
        missing,
      ),
      nutrition: overlay(
        "The sources checked on Dec 4, 2026 do not report a nutrient recipe or strength.",
        [],
        missing,
      ),
      training: overlay(
        "Danko calls it suited to Screen of Green. THCFarmer growers top, SCROG and supercrop through the first three weeks of flower to keep it in the tent. If you run an autoflowering version, keep training gentle: an autoflower carries ruderalis genetics, so it is not the 1990s clone.",
        [
          tendency("Suited to Screen of Green (Danko, 2005).", "sd-danko-top-ten-2005"),
          tendency(
            "Growers top, SCROG and supercrop through the first three weeks of flower (THCFarmer).",
            "sd-thcfarmer",
          ),
        ],
        missing,
      ),
      common_issues: overlay(
        "Danko (2005) called it notoriously difficult to cultivate and a low yielder. Katsu says the Chaco cut's yield is medium, and that the two reports conflict with Danko. THCFarmer says the best cuts can be finicky.",
        [
          tendency("Notoriously difficult to cultivate, and a low yielder (Danko, 2005).", "sd-danko-top-ten-2005"),
          tendency("Chaco cut yield is medium; highly susceptible to fungal pathogens (Katsu Seeds).", "sd-katsu"),
          tendency("The best cuts can be finicky (THCFarmer).", "sd-thcfarmer"),
        ],
        missing,
      ),
      harvest: overlay(
        "Judge maturity from the plant, not the calendar. Awards that check out: 2005 IC420 Growers Cup, 1st and 2nd in the Independent Grower's Cup (Sativa) for ECSD entries from Jimmynitz and Smokeypufmaster, and 3rd in the Breeder/Seed Co. (Sativa) category for Reservoir Seeds/Rezdog's ECSD. These are two separate categories at ICMag's own cup. 2020 Cannabis Cup Illinois People's Choice, 2nd place Sativa Flower, “Sour Diesel by Rythm,” a licensed producer's product. High Times “25 Greatest Strains of All Time” ranked it #3 (editorial list, not a competition). Danko's “Top Ten Strains of 2005” lists ECSD first; the entries are not numbered. Leafly lists it as a Strain of the Year 2025 nominee, not a winner. We found no record of the clone winning the overall Amsterdam High Times Cannabis Cup, and no 1990s cup result for it. Soma's NYC Diesel Amsterdam placements from 2001 to 2004 belong to that seed line and are not counted here.",
        [
          tendency(
            "2005 IC420: two separate sativa categories, not one sweep (ICMag, Apr 20, 2005).",
            "sd-icmag-2005",
          ),
          tendency(
            "2020 Illinois People's Choice, 2nd Sativa Flower, Sour Diesel by Rythm (High Times, Sep 28, 2020).",
            "sd-hightimes-illinois-2020",
          ),
          tendency("Ranked #3 on an editorial list (High Times, Oct 9, 2014).", "sd-hightimes-25-greatest-2014"),
        ],
        missing,
      ),
      post_harvest: overlay(
        "Lab results below are for products sold under the name, not custody-verified clones. Canniseur, citing Leafly's lab partners, describes three recurring terpene profiles under the label: limonene-dominant, terpinolene-dominant and myrcene-dominant. In the 2019 genetics study, seven dispensary samples labeled Sour Diesel varied widely in genetic assignment (standard deviation 53.74, Table 2), and the authors warn that consumers could be given inconsistent products under one strain name. An aggregate of 1,071 state lab tests of flower labeled Sour Diesel (8 states) had median total THC 21.68%, middle half 19.00% to 25.30%. Median terpenes: β-caryophyllene 0.40%, limonene 0.37%, β-myrcene 0.26%. Of 972 tests that reported CBD, 358 found none and 2 reached 1% (sourdiesel.com, data: Cannlytics). One Vermont product (Onward Analytics, Jan 31, 2024) reported total terpenes 1.7138%: limonene 0.473%, β-caryophyllene 0.4103%, myrcene 0.3855%. Another (BIA Diagnostics, Dec 16, 2025) reported limonene 0.281%, β-caryophyllene 0.270%, ocimene 0.234%, β-myrcene 0.183%.",
        [
          tendency(
            "Median total THC 21.68% across 1,071 labeled-flower tests; this is not a custody-verified clone (sourdiesel.com / Cannlytics).",
            "sd-sourdiesel-com",
          ),
          tendency(
            "Seven dispensary samples labeled Sour Diesel, standard deviation 53.74 (Schwabe & McGlaughlin 2019).",
            "sd-schwabe-2019",
          ),
        ],
        missing,
      ),
      pheno_tips: overlay(
        "The original is described as a clone. AJ says there are a million other Diesels out there, crosses, bagseed and mislabeled stuff included. Named cuts (AJ, Chaco, DHK, JP, Hunter Mountain) are provenance tags, not DNA-verified. Seed company entries are the companies' own claims and are named but not linked: Royal Queen Seeds lists Original Diesel × (Northern Lights × Shiva × Hawaiian), 65–70 days; Barney's Farm lists Chemdawg × Super Skunk, 70–75 days; Humboldt Seed Organization Sour Diesel #2 lists Mexican sativa × Afghan × Kemo, 70–77 days, a different cross.",
        [
          tendency(
            "Reservoir Seeds (Rezdog): Danko reported in 2005 that the breeder had back-crossed the original several times and was close to a stabilized IBL.",
            "sd-danko-top-ten-2005",
          ),
          tendency(
            "Katsu Seeds Sour Diesel line is built on Stoney's male from the Rezdog Sour IBL selection, per Katsu.",
            "sd-katsu",
          ),
          tendency(
            "Soma Seeds NYC Diesel is a separate seed line. NugHub, summarizing Leafly, lists Mexican and Afghani landrace parents.",
            "sd-nughub",
          ),
        ],
        missing,
      ),
      missing_information: overlay(missing.join(" "), [], missing),
    };
    return {
      slug: "sour-diesel",
      name: "Sour Diesel",
      aliases: ["East Coast Sour Diesel", "ECSD", "AJ's Sour Diesel", "Sour D", "Sour Deez"],
      breeder:
        "Unknown / disputed. Kept and spread by AJ; a breeder known as the Weasel is credited in competing accounts.",
      lineage:
        "Chem 91 plus a disputed second parent (Super Skunk and Northern Lights lines are most often named)",
      intro:
        "Sour Diesel is a 1990s New York cannabis cultivar that reportedly traces to Chem 91 (Chemdog) genetics. The original circulates as a clone-only cut, usually called East Coast Sour Diesel (ECSD) or AJ's Sour Diesel. Who made it, and from which second parent, is disputed. We found no 1990s breeder record or lab pedigree. Reports put the clone at roughly 10 to 12 weeks of flower, and seed packs sold under the same name are described as outcrosses or inbred lines, not the original.",
      dek: "Source-backed record. Sources last checked Dec 4, 2026.",
      metaDescription:
        "Sour Diesel (ECSD) is a disputed 1990s New York clone. Compare origin accounts, clone vs seed versions, reported 10–12 week flower time and lab data.",
      seoTitle: "Sour Diesel Strain: Origin, Clone vs Seed, Lineage | Verdant",
      articleHeadline: "Sour Diesel Strain: Origin, Clone vs Seed, Lineage",
      lifeCycle: "photoperiod",
      seedExpression: "clone_only",
      seedExpressionSummary: "Clone-only (original cut)",
      marketClassification: "unknown",
      difficulty: "Advanced",
      heightCategory: "variable",
      flowerWeeks: "About 10–12 weeks (70–85 days) reported for the clone",
      floweringDays: [70, 85],
      stretch: [null, null],
      thc: [null, null],
      thcSummary: "Information limited. Lab data below is for products labeled Sour Diesel.",
      cbdSummary: "Information limited. Lab data below is for products labeled Sour Diesel.",
      chemotype: "unknown",
      sourceKey: "sd-leafly",
      sourceKeys: keys,
      omitCommonSources: true,
      verificationStatus: "verified",
      dataOrigin: "editorial",
      lastVerifiedAt: CHECKED,
      guideVersion: 2,
      datePublished: PUBLISHED,
      dateModified: "2026-12-04",
      terpenes: [
        { name: "beta-caryophyllene", aromas: ["peppery"], valuePct: 0.4 },
        { name: "limonene", aromas: ["citrus"], valuePct: 0.37 },
        { name: "beta-myrcene", aromas: ["herbal"], valuePct: 0.26 },
      ],
      terpeneSourceKey: "sd-sourdiesel-com",
      tendencies: {},
      editorialOverlays: sections,
      phenoHuntFocus: [
        "Which cut or seed line you actually have",
        "Flower day versus the 10–12 week reports",
        "Fuel, citrus, and skunk aroma",
        "Fungal pressure",
      ],
      sampleAromas: ["Fuel and citrus direction", "Skunk direction"],
      lineageClaims: [
        {
          claim: "Chemdawg × Super Skunk (Leafly strain page). sourdiesel.com says most accounts trace it to Chem 91 × Super Skunk, with the second parent disputed.",
          source: "Leafly; sourdiesel.com",
          date: "Leafly date not shown; sourdiesel.com updated Oct 3, 2026",
        },
        {
          claim:
            "Chem 91 × an unknown hermaphrodite from the Weasel's grow room. Katsu says this is commonly told as Chemdog ’91 × “DNL,” accidental.",
          source: "High Times; Katsu Seeds",
          date: "Sep 7, 2016; Katsu date not shown",
        },
        {
          claim:
            "Chem 91 seeds pollinated by a Sensi Seeds strain (Northern Lights #5, Hawaiian Indica or Super Skunk). AJ, assumed, not confirmed.",
          source: "Leaf Nation",
          date: "Nov 2023",
        },
        {
          claim: "Chem Lights (Northern Lights × Chemdog) male × Super Skunk. Per Stoney, as posted in 2021 and quoted by Katsu Seeds.",
          source: "Katsu Seeds",
          date: "2021 quote; page date not shown",
        },
        {
          claim:
            "’91 Chemdawg × Massachusetts Super Skunk and Northern Lights, “according to DNA” Genetics, as relayed by Leafly. DNA's own page was not opened.",
          source: "Leafly",
          date: "Dec 1, 2022",
        },
        {
          claim:
            "Chem 91 and an OG Kush influence. Danko wrote in 2005 that the clone “betrays its OG Kush parentage.” No other source on this page says this.",
          source: "Danny Danko",
          date: "Dec 25, 2005",
        },
      ],
      sameNameLines: [
        {
          name: "AJ's Sour Diesel (AJ cut)",
          breeder: "Unknown",
          lineage: "Named for AJ, a primary keeper and distributor of the cut, per Katsu.",
          seedType: "Clone tag",
          relation: "Provenance tag, not DNA-verified",
          source: "Katsu Seeds",
          date: "Date not shown",
        },
        {
          name: "Chaco cut",
          breeder: "Unknown",
          lineage:
            "Documented by a European grower who started a forum thread in 2009. Katsu says it appears to be the same underlying ECSD clone-only.",
          seedType: "Clone tag",
          relation: "Same-clone claim, not a genotype comparison",
          source: "Katsu Seeds",
          date: "Date not shown",
        },
        {
          name: "Reservoir Seeds (Rezdog)",
          breeder: "Rezdog",
          lineage: "Danko reported back-crosses of the original toward a stabilized IBL.",
          seedType: "IBL (reported)",
          relation: "Seed line, not the original clone",
          source: "Danny Danko",
          date: "Dec 25, 2005",
        },
        {
          name: "Soma Seeds NYC Diesel",
          breeder: "Soma Seeds",
          lineage: "NugHub, summarizing Leafly, lists Mexican and Afghani landrace parents.",
          seedType: "Separate seed line",
          relation: "Not counted as Sour Diesel",
          source: "NugHub",
          date: "Oct 23, 2026",
        },
        {
          name: "Royal Queen Seeds Sour Diesel",
          breeder: "Royal Queen Seeds",
          lineage: "Listed as Original Diesel × (Northern Lights × Shiva × Hawaiian), 65–70 days.",
          seedType: "Seed company marketing",
          relation: "Named, not linked",
          source: "Product page (not linked)",
          date: "Checked in the Dec 4, 2026 review",
        },
        {
          name: "Barney's Farm Sour Diesel",
          breeder: "Barney's Farm",
          lineage: "Listed as Chemdawg × Super Skunk, 70–75 days.",
          seedType: "Seed company marketing",
          relation: "Named, not linked",
          source: "Barney's Farm blog (not linked)",
          date: "May 21, 2026",
        },
      ],
      sameNameNote:
        "Seed company entries are the companies' own claims. Product pages are named but not linked. Soma's NYC Diesel placements from 2001 to 2004 belong to that seed line.",
      editorialFaq: FAQ,
    };
  }
}
