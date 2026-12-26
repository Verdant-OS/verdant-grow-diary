/** Public pages the homepage footer links to. Paths and labels are pinned by a test. */
export const HOMEPAGE_DISCOVERY_NAV_LABEL = "Explore Verdant";

export const HOMEPAGE_DISCOVERY_LINKS = [
  { to: "/quick-log", label: "Quick Log" },
  { to: "/guides", label: "Grower guides" },
  { to: "/help", label: "Help" },
] as const;
