import { useState, useEffect } from "react";
import { ImageOff, Sprout } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  PlantCardPhotoPresentation,
  type PlantCardPhotoPhase,
} from "@/lib/plantCardPhotoPresentationRules";

interface Props {
  src?: string | null;
  /** Classified display URL. Used when `src` is still empty and phase is ready. */
  readySrc?: string | null;
  alt?: string;
  className?: string;
  iconClassName?: string;
  caption?: string;
  ctaLabel?: string | null;
  testId?: string;
  /**
   * When set, loading and error stay distinct from the empty caption.
   * Omitted keeps the historical placeholder for a missing URL.
   */
  phase?: PlantCardPhotoPhase;
  /** Makes the photo a control that opens the shared viewer. */
  onOpen?: () => void;
}

/**
 * Pure presenter for a plant photo. Renders the given display URL or
 * the themed placeholder when the URL is missing / errors. Contains
 * no data-access logic. Callers (see `PlantPhoto`) are responsible
 * for resolving durable references to display URLs.
 */
export default function PlantPhotoView({
  src,
  alt = "",
  className,
  iconClassName = "h-6 w-6",
  caption = PlantCardPhotoPresentation.emptyCaption,
  ctaLabel = PlantCardPhotoPresentation.emptyCta,
  testId = "plant-photo",
  phase,
  readySrc,
  onOpen,
}: Props) {
  const trimmed = typeof src === "string" ? src.trim() : "";
  const ready = typeof readySrc === "string" ? readySrc.trim() : "";
  const shown = trimmed || (phase === "ready" ? ready : "");
  const [errored, setErrored] = useState(false);
  // Reset the error latch when the resolved src changes (e.g. after
  // a fresh upload replaces the previous photo).
  useEffect(() => {
    setErrored(false);
  }, [trimmed, ready]);
  const showLoading = phase === "loading";
  const showError = phase === "error" || (phase === "ready" && errored);
  const showPlaceholder = showError || (!showLoading && (!trimmed || errored) && phase !== "ready");

  if (showLoading) {
    return (
      <div
        className={cn("bg-muted animate-pulse", className)}
        data-testid={`${testId}-loading`}
        role="img"
        aria-busy="true"
        aria-label={PlantCardPhotoPresentation.loadingLabel}
      />
    );
  }

  if (showError) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-1.5 bg-secondary/40 text-muted-foreground",
          className,
        )}
        data-testid={`${testId}-error`}
        aria-label={PlantCardPhotoPresentation.errorCaption}
        role="img"
      >
        <ImageOff className={iconClassName} />
        <span
          className="text-[10px] uppercase tracking-wider"
          data-testid={`${testId}-error-caption`}
        >
          {PlantCardPhotoPresentation.errorCaption}
        </span>
        {ctaLabel && (
          <span
            className="text-[10px] uppercase tracking-wider text-primary/80"
            data-testid={`${testId}-error-cta`}
          >
            {ctaLabel}
          </span>
        )}
      </div>
    );
  }

  if (showPlaceholder) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-1.5 bg-secondary/40 text-muted-foreground",
          className,
        )}
        data-testid={`${testId}-placeholder`}
        aria-label={caption}
        role="img"
      >
        <div className="flex items-center gap-1.5 opacity-70">
          <Sprout className={iconClassName} />
          <ImageOff className="h-3.5 w-3.5" />
        </div>
        <span
          className="text-[10px] uppercase tracking-wider"
          data-testid={`${testId}-placeholder-caption`}
        >
          {caption}
        </span>
        {ctaLabel && (
          <span
            className="text-[10px] uppercase tracking-wider text-primary/80"
            data-testid={`${testId}-placeholder-cta`}
          >
            {ctaLabel}
          </span>
        )}
      </div>
    );
  }

  const image = (
    <img
      src={shown}
      alt={alt}
      onError={() => setErrored(true)}
      className={cn("w-full h-full object-cover", className)}
      data-testid={testId}
      loading="lazy"
    />
  );

  if (!onOpen) return image;

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open photo: ${alt || "Plant photo"}`}
      data-testid={`${testId}-open`}
      className={cn(
        "block w-full focus:outline-hidden focus:ring-2 focus:ring-primary/60",
        className,
      )}
    >
      {image}
    </button>
  );
}
