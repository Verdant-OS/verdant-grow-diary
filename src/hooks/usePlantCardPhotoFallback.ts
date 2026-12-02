/**
 * usePlantCardPhotoFallback — the diary-photo fallback for a grid of plant
 * cards (#2257 option A, first shipped on /plants in #3121).
 *
 * A card whose plant has no usable profile photo, or whose profile photo failed
 * to resolve, shows that plant's newest owned diary photo. Selection is the
 * pure `plantListPhotoFallbackRules`; private photos are signed in one capped
 * batch by `useDiaryPhotoDisplayRows`, which only signs the viewer's own paths.
 *
 * Read-only: the caller passes diary rows it already loads. No query of its
 * own, no writes.
 */
import { useCallback, useMemo, useState } from "react";

import { useAuth } from "@/store/auth";
import {
  useDiaryPhotoDisplayRows,
  type DiaryPhotoDisplayRow,
} from "@/hooks/useDiaryPhotoDisplayRows";
import {
  plantListPhotoFallbackUrls,
  selectPlantListPhotoFallbackRows,
  type PlantListPhotoFallbackPlant,
} from "@/lib/plantListPhotoFallbackRules";

export interface PlantCardPhotoFallback {
  /** Plant id → display URL of its newest diary photo, for `PlantPhoto fallbackSrc`. */
  fallbackByPlantId: ReadonlyMap<string, string>;
  /** Pass to `PlantPhoto onProfileUnavailable` so a failed profile photo falls back too. */
  noteProfileUnavailable: (source: string) => void;
}

export function usePlantCardPhotoFallback(input: {
  plants: ReadonlyArray<PlantListPhotoFallbackPlant>;
  diaryRows: ReadonlyArray<unknown> | null | undefined;
}): PlantCardPhotoFallback {
  const { user } = useAuth();
  const viewerUserId = user?.id ?? null;
  const { plants, diaryRows } = input;

  const [unavailableKeys, setUnavailableKeys] = useState<ReadonlySet<string>>(() => new Set());
  const noteProfileUnavailable = useCallback(
    (source: string) => {
      const key = JSON.stringify([viewerUserId, source]);
      setUnavailableKeys((previous) =>
        previous.has(key) ? previous : new Set([...previous, key]),
      );
    },
    [viewerUserId],
  );
  const unavailableProfilePhotoPlantIds = useMemo(
    () =>
      new Set(
        plants
          .filter((plant) => unavailableKeys.has(JSON.stringify([viewerUserId, plant.photo])))
          .map((plant) => plant.id),
      ),
    [plants, unavailableKeys, viewerUserId],
  );

  const fallbackRows = useMemo(
    () =>
      selectPlantListPhotoFallbackRows({
        plants,
        diaryRows,
        viewerUserId,
        unavailableProfilePhotoPlantIds,
      }),
    [plants, diaryRows, viewerUserId, unavailableProfilePhotoPlantIds],
  );
  const display = useDiaryPhotoDisplayRows(fallbackRows as ReadonlyArray<DiaryPhotoDisplayRow>);
  const fallbackByPlantId = useMemo(() => plantListPhotoFallbackUrls(display.rows), [display.rows]);

  return { fallbackByPlantId, noteProfileUnavailable };
}
