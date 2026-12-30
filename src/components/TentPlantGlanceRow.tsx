import { useId, useState, type MouseEvent } from "react";
import { Plus, Sprout } from "lucide-react";

import { usePlantProfilePhotoSource } from "@/hooks/usePlantProfilePhotoSource";
import { Link } from "@/lib/react-router-compat";
import type { PlantQuickLogPrefill } from "@/lib/plantQuickLogPrefillRules";
import { dispatchTentPlantRosterQuickLog } from "@/lib/tentPlantRosterQuickActions";

interface Props {
  name: string;
  href: string;
  /** One line about the plant's newest log, already worded by the rules. */
  status: string;
  /** Display URL of the plant's newest diary photo, shown ahead of the profile photo. */
  diaryPhotoUrl: string | null;
  /** The plant's own profile photo reference, shown when no diary photo displays. */
  profilePhoto: string | null;
  /** Opens the shared Quick Log on this plant. Null while its context is unknown. */
  quickLogPrefill: PlantQuickLogPrefill | null;
  testId: string;
}

/**
 * One plant on the Tent page: photo, name with its last log, and a "+" that
 * opens the shared Quick Log drawer on this plant. The plant link covers the
 * whole row; the button sits beside it (never inside) and above it.
 */
export default function TentPlantGlanceRow({
  name,
  href,
  status,
  diaryPhotoUrl,
  profilePhoto,
  quickLogPrefill,
  testId,
}: Props) {
  const statusId = useId();
  const [failedUrls, setFailedUrls] = useState<ReadonlyArray<string>>([]);
  const diaryUrl = diaryPhotoUrl && !failedUrls.includes(diaryPhotoUrl) ? diaryPhotoUrl : null;
  const profile = usePlantProfilePhotoSource(diaryUrl ? null : profilePhoto);
  const profileUrl =
    profile.displayUrl && !failedUrls.includes(profile.displayUrl) ? profile.displayUrl : null;
  const photoUrl = diaryUrl ?? profileUrl;

  const openQuickLog = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dispatchTentPlantRosterQuickLog(quickLogPrefill);
  };

  return (
    <div className="relative flex items-center gap-3 rounded-xl border border-border/60 bg-secondary/40 p-2 hover:bg-secondary">
      {photoUrl ? (
        <img
          src={photoUrl}
          alt={diaryUrl ? `Latest photo of ${name}` : `Profile photo of ${name}`}
          loading="lazy"
          decoding="async"
          onError={() => setFailedUrls((failed) => [...failed, photoUrl])}
          className="h-12 w-12 shrink-0 rounded-lg object-cover"
          data-testid={`${testId}-photo`}
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
          data-testid={`${testId}-no-photo`}
        >
          <Sprout className="h-5 w-5" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <Link
          to={href}
          aria-describedby={statusId}
          className="block text-sm font-medium after:absolute after:inset-0 after:rounded-xl focus-visible:outline-hidden focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-offset-2 focus-visible:after:ring-offset-background"
          data-testid={testId}
        >
          <span className="block truncate">{name}</span>
        </Link>
        <p
          id={statusId}
          className="truncate text-xs text-muted-foreground"
          data-testid={`${testId}-status`}
        >
          {status}
        </p>
      </div>
      <button
        type="button"
        aria-label={`Log for ${name}`}
        disabled={!quickLogPrefill}
        onClick={openQuickLog}
        className="relative z-10 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-border/60 bg-background text-primary hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50"
        data-testid={`${testId}-log`}
      >
        <Plus className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
