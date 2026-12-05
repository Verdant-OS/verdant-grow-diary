import { useEffect } from "react";
import PlantPhotoView from "@/components/PlantPhotoView";
import { usePlantProfilePhotoSource } from "@/hooks/usePlantProfilePhotoSource";
import { PlantCardPhotoPresentation } from "@/lib/plantCardPhotoPresentationRules";

interface Props {
  src?: string | null;
  /**
   * Used only when the profile photo does not resolve to a display URL. Must
   * already be a validated display URL (Plant Detail passes the newest diary
   * photo from useDiaryPhotoDisplayRows), so it is rendered as given.
   */
  fallbackSrc?: string | null;
  /** True while the diary fallback for this card is still loading or signing. */
  fallbackPending?: boolean;
  /** True when that fallback read or its signing failed. */
  fallbackFailed?: boolean;
  /**
   * False in the frame after this profile sign fails and before the caller
   * records it. The card stays on the loading placeholder for that frame.
   */
  fallbackKnown?: boolean;
  /** Notify the caller after this exact profile reference fails to resolve. */
  onProfileUnavailable?: (source: string) => void;
  alt?: string;
  className?: string;
  iconClassName?: string;
  caption?: string;
  ctaLabel?: string | null;
  testId?: string;
  onOpen?: (displayUrl: string) => void;
}

/**
 * Thin wrapper that resolves a persisted `plants.photo_url` value
 * (which may be a durable `storage://` reference, a legacy http(s)
 * URL, a permitted data: URL, or a local blob: preview) into a
 * display URL, then delegates rendering to the pure `PlantPhotoView`
 * presenter. A signed URL that is still loading is a loading
 * placeholder, not the empty-photo caption. A failed read is its own state.
 */
export default function PlantPhoto({
  src,
  fallbackSrc,
  fallbackPending = false,
  fallbackFailed = false,
  fallbackKnown = true,
  onProfileUnavailable,
  alt = "",
  className,
  iconClassName,
  caption,
  ctaLabel,
  testId,
  onOpen,
}: Props) {
  const resolved = usePlantProfilePhotoSource(src);
  useEffect(() => {
    if (
      resolved.isError &&
      !resolved.isLoading &&
      !resolved.displayUrl &&
      typeof src === "string"
    ) {
      onProfileUnavailable?.(src);
    }
  }, [onProfileUnavailable, resolved.displayUrl, resolved.isError, resolved.isLoading, src]);
  const decision = PlantCardPhotoPresentation.resolve({
    profileDisplayUrl: resolved.displayUrl,
    profileLoading: resolved.isLoading,
    profileError: resolved.isError,
    fallbackDisplayUrl: typeof fallbackSrc === "string" ? fallbackSrc : null,
    fallbackPending,
    fallbackError: fallbackFailed,
    fallbackKnown,
  });
  return (
    <PlantPhotoView
      src={resolved.displayUrl}
      readySrc={decision.src}
      phase={decision.phase}
      alt={alt}
      className={className}
      iconClassName={iconClassName}
      caption={caption}
      ctaLabel={ctaLabel}
      testId={testId}
      onOpen={onOpen && decision.src ? () => onOpen(decision.src as string) : undefined}
    />
  );
}
