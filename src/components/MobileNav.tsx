import { Link, NavLink, useLocation } from "@/lib/react-router-compat";
import {
  LayoutDashboard,
  Box,
  NotebookText,
  ListChecks,
  Bell,
  MoreHorizontal,
  Sprout,
  Leaf,
  Activity,
  Stethoscope,
  Settings,
  ClipboardCheck,
  LineChart,
  Users,
  Dna,
  GitFork,
  History,
  PlugZap,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import {
  ANALYTICS_CONSENT_BANNER_LIFT_CLASS,
  ANALYTICS_CONSENT_BANNER_SPACER_CLASS,
} from "@/lib/analyticsConsentBannerLayout";
import { useState } from "react";
import OperatorModeLink from "@/components/OperatorModeLink";
import { AiPlantCheckDisplayCopy } from "@/constants/aiPlantCheckDisplayCopy";
import { isNavigationItemActive, type NavigationActiveRule } from "@/lib/navigationActiveRules";
import {
  LABS_NAVIGATION_DESTINATIONS,
  resolveLabsNavigationDestinations,
  resolveMobilePrimaryHref,
  type LabsNavigationDestinationId,
} from "@/lib/growerNavigationRules";
import { resolveNavigationGrowId } from "@/lib/navigationGrowIdRules";
import { resolveMobileTentHref } from "@/lib/mobileTentNavRules";
import { useTents } from "@/hooks/use-tents";
import { useGrows } from "@/store/grows";

type PrimaryItem = MoreItem & NavigationActiveRule;

/**
 * Phone first row: Grow / Timeline / Library. Grow is the session-aware
 * home. Log stays reachable in the Library sheet. Tents, Plants and Alerts
 * stay reachable there too.
 */
export const primary: PrimaryItem[] = [
  { to: "/", label: "Grow", icon: LayoutDashboard, end: true, aliases: ["/dashboard"] },
  { to: "/timeline", label: "Timeline", icon: NotebookText },
];

export interface MoreItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Match the route exactly, so "/" does not light up on every page. */
  end?: boolean;
}

export interface MoreGroup {
  heading: string;
  items: MoreItem[];
}

const labsIcons: Record<LabsNavigationDestinationId, LucideIcon> = {
  phenoHunt: Dna,
  breedingPrograms: GitFork,
  lineageRepair: Wrench,
  agentIntegrations: PlugZap,
  aiSessions: History,
  genetics: Dna,
};

const labsItems: MoreItem[] = LABS_NAVIGATION_DESTINATIONS.map((item) => ({
  ...item,
  icon: labsIcons[item.id],
}));

/**
 * Mobile More sheet — grouped for grower-first scanning.
 * Order is intentional: Daily (today's actions) → Insight (signals) →
 * Cultivation (workspace structure) → Daily (today's actions) →
 * Insight (signals) → Labs (advanced tools) → Account.
 *
 * Tents, Plants and Alerts moved here from the first row; Quick Log is the
 * first-row Log tab, so it is not repeated. Operator-only
 * surfaces are NOT included here — they render separately via the
 * role-gated OperatorModeLink.
 */
export const moreGroups: MoreGroup[] = [
  {
    heading: "Cultivation",
    items: [
      // The Tent tab opens the grower's tent once they have one, so this is
      // the phone's way back to the Dashboard (the desktop sidebar's label).
      { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
      { to: "/grows", label: "My Grows", icon: Sprout },
      { to: "/tents", label: "Tents", icon: Box },
      { to: "/plants", label: "Plants", icon: Leaf },
    ],
  },
  {
    heading: "Daily",
    items: [
      { to: "/daily-check", label: "Log", icon: ClipboardCheck },
      { to: "/actions", label: "Action Queue", icon: ListChecks },
    ],
  },
  {
    heading: "Insight",
    items: [
      { to: "/alerts", label: "Alerts", icon: Bell },
      { to: "/sensors", label: "Sensors", icon: Activity },
      { to: "/doctor", label: AiPlantCheckDisplayCopy.productName(), icon: Stethoscope },
      { to: "/reports", label: "Reports", icon: LineChart },
    ],
  },
  {
    heading: "Labs",
    items: labsItems,
  },
  {
    heading: "Account",
    items: [
      { to: "/settings", label: "Settings", icon: Settings },
      { to: "/invite", label: "Invite a Grower", icon: Users },
    ],
  },
];

/**
 * Back-compat flat export. Some tests and call sites still read a flat
 * `more` array; preserve the contract by flattening the grouped source
 * of truth.
 */
export const more: MoreItem[] = moreGroups.flatMap((g) => g.items);

export default function MobileNav() {
  const [open, setOpen] = useState(false);
  const { pathname, search } = useLocation();
  const navigationGrowId = resolveNavigationGrowId({ pathname, search });
  const { data: tents } = useTents();
  const { activeGrowId } = useGrows();
  // Tent opens the grower's tent; Home is the fallback when none is clear.
  const tentHref = resolveMobileTentHref({ pathname, tents, activeGrowId });
  const labsNavItems: MoreItem[] = resolveLabsNavigationDestinations(navigationGrowId).map(
    (item) => ({
      ...item,
      icon: labsIcons[item.id],
    }),
  );
  return (
    <nav
      aria-label="Primary navigation"
      className={cn(
        "fixed inset-x-2 bottom-2 z-30 rounded-2xl border border-border/60 bg-card/90 shadow-elevated backdrop-blur-2xl pb-[env(safe-area-inset-bottom)] md:hidden",
        ANALYTICS_CONSENT_BANNER_LIFT_CLASS,
      )}
    >
      <div className="grid grid-cols-3 h-16">
        {primary.map((n) => {
          const isGrow = n.label === "Grow";
          const href = isGrow ? tentHref : resolveMobilePrimaryHref(n.to, navigationGrowId);
          const active =
            isNavigationItemActive(pathname, n) || (isGrow && href !== "/" && pathname === href);
          return (
            <Link
              key={n.to}
              to={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] transition-colors",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
              )}
            >
              <n.icon className="h-5 w-5" />
              {n.label}
            </Link>
          );
        })}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className="flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] text-muted-foreground hover:bg-muted/50 hover:text-foreground">
            <MoreHorizontal className="h-5 w-5" />
            Library
          </SheetTrigger>
          <SheetContent
            side="bottom"
            data-testid="mobile-more-sheet"
            className="flex max-h-[calc(100dvh-0.75rem)] flex-col overflow-hidden rounded-t-2xl"
          >
            <SheetHeader className="shrink-0">
              <SheetTitle className="font-display">Navigation</SheetTitle>
              <SheetDescription className="sr-only">Choose a Verdant destination.</SheetDescription>
            </SheetHeader>
            <div
              role="region"
              aria-label="More navigation destinations"
              tabIndex={0}
              data-testid="mobile-more-scroll-region"
              className="mt-4 min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain pb-[calc(1.5rem+env(safe-area-inset-bottom))] pr-1 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {moreGroups.map((group) => (
                <section
                  key={group.heading}
                  aria-label={group.heading}
                  data-testid={`mobile-more-group-${group.heading.toLowerCase()}`}
                >
                  <h3 className="px-1 mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    {group.heading}
                  </h3>
                  <div className="grid grid-cols-3 gap-2">
                    {(group.heading === "Labs" ? labsNavItems : group.items).map((m) => (
                      <NavLink
                        key={m.to}
                        to={resolveMobilePrimaryHref(m.to, navigationGrowId)}
                        end={m.end}
                        onClick={() => setOpen(false)}
                        className={({ isActive }) =>
                          cn(
                            "flex flex-col items-center gap-1.5 py-3 rounded-xl border border-border/50 text-xs",
                            isActive
                              ? "bg-primary/10 text-primary border-primary/40"
                              : "bg-secondary/30 text-foreground",
                          )
                        }
                      >
                        <m.icon className="h-5 w-5" />
                        {m.label}
                      </NavLink>
                    ))}
                  </div>
                </section>
              ))}
              {/*
                Operator surfaces are role-gated inside OperatorModeLink
                (server-side has_role check). It renders nothing for
                growers, so operator routes never enter the normal
                grower mobile nav DOM.
              */}
              <div className="grid grid-cols-3 gap-2">
                <OperatorModeLink variant="mobile" onNavigate={() => setOpen(false)} />
              </div>
              {/* The consent banner (z-[100]) covers the sheet's bottom edge until it
                  is answered; this strip lets the last row scroll above it. */}
              <div
                aria-hidden="true"
                data-testid="mobile-more-consent-banner-spacer"
                className={ANALYTICS_CONSENT_BANNER_SPACER_CLASS}
              />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  );
}
