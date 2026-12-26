import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useAnalyticsConsent } from "@/hooks/useAnalyticsConsent";
import { Button } from "@/components/ui/button";
import { useAnalyticsConsentBannerReachable } from "@/hooks/useAnalyticsConsentBannerReachable";
import {
  ANALYTICS_CONSENT_BANNER_OFFSET_PROPERTY,
  analyticsConsentBannerOffsetValue,
} from "@/lib/analyticsConsentBannerLayout";

/**
 * Explicit opt-in gate for analytics. Nothing analytics-related loads until
 * the grower presses Accept; Decline stores a durable refusal so the banner
 * does not reappear. The copy names the paid-activation event. Rendered only
 * after hydration to avoid a mismatch.
 *
 * While visible, the measured height is published as a document offset so
 * page content can sit above the fixed bar.
 *
 * On a phone the copy sits beside the two stacked actions in smaller type, so
 * the bar stays short (Cheek, 2026-12-05). Both actions keep 44px targets.
 */
export function AnalyticsConsentBanner() {
  const { decision, hydrated, accept, decline } = useAnalyticsConsent();
  // An open Quick Log sheet disables pointer events outside itself; it holds
  // this so the banner can still be answered without closing it (VER-543).
  const reachable = useAnalyticsConsentBannerReachable();
  const bannerRef = useRef<HTMLDivElement>(null);
  const visible = hydrated && decision === "unset";

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (!visible) {
      root.style.removeProperty(ANALYTICS_CONSENT_BANNER_OFFSET_PROPERTY);
      return;
    }
    const node = bannerRef.current;
    if (!node) return;

    const publish = () => {
      const value = analyticsConsentBannerOffsetValue(node.getBoundingClientRect().height);
      if (value) root.style.setProperty(ANALYTICS_CONSENT_BANNER_OFFSET_PROPERTY, value);
      else root.style.removeProperty(ANALYTICS_CONSENT_BANNER_OFFSET_PROPERTY);
    };
    publish();
    // The page root can mount after this banner. Keep the banner last so it is
    // not the first Tab stop.
    const keepLast = () => {
      if (node.parentElement === document.body && document.body.lastElementChild !== node) {
        document.body.appendChild(node);
      }
    };
    keepLast();
    const orderObserver = new MutationObserver(keepLast);
    orderObserver.observe(document.body, { childList: true });

    if (typeof ResizeObserver === "undefined") {
      return () => {
        orderObserver.disconnect();
        root.style.removeProperty(ANALYTICS_CONSENT_BANNER_OFFSET_PROPERTY);
      };
    }
    const observer = new ResizeObserver(publish);
    observer.observe(node);
    return () => {
      observer.disconnect();
      orderObserver.disconnect();
      root.style.removeProperty(ANALYTICS_CONSENT_BANNER_OFFSET_PROPERTY);
    };
  }, [visible]);

  if (!visible) return null;

  const banner = (
    <div
      ref={bannerRef}
      role="dialog"
      aria-label="Analytics consent"
      data-testid="analytics-consent-banner"
      data-analytics-consent-banner=""
      style={reachable ? { pointerEvents: "auto" } : undefined}
      className="fixed inset-x-0 bottom-0 z-[100] border-t border-border bg-card/95 px-3 py-1.5 backdrop-blur supports-[backdrop-filter]:bg-card/80 sm:px-4"
    >
      <div className="mx-auto flex max-w-3xl flex-row items-center gap-2 sm:justify-between sm:gap-3">
        <p className="min-w-0 flex-1 text-[11px] leading-tight text-muted-foreground sm:text-sm sm:leading-normal">
          We use Google Analytics to understand which parts of Verdant growers actually use.
          Accepting also enables Ahrefs and PostHog. PostHog uses your account ID to record when you
          first activate a paid plan. Your diary entries, payment details and email stay out of that
          event.
        </p>
        <div className="flex w-32 shrink-0 flex-col gap-1 sm:w-auto sm:flex-row sm:gap-2">
          <Button
            variant="outline"
            className="min-h-11 w-full px-2 text-xs sm:w-auto sm:px-4 sm:text-sm"
            data-testid="analytics-consent-decline"
            onClick={decline}
          >
            Decline
          </Button>
          <Button
            className="min-h-11 w-full px-2 text-xs sm:w-auto sm:px-4 sm:text-sm"
            data-testid="analytics-consent-accept"
            onClick={accept}
          >
            Accept analytics
          </Button>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") return banner;
  return createPortal(banner, document.body);
}

export default AnalyticsConsentBanner;
