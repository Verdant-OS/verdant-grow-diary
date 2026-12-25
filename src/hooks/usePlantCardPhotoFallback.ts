/**
 * usePlantCardPhotoFallback — the diary-photo fallback for a grid of plant
 * cards (#2257 option A, first shipped on /plants in #3121).
 *
 * A card whose plant has no usable profile photo, or whose profile photo failed
 * to resolve, shows that plant's newest owned diary photo. The Tent page rows
 * show the newest diary photo of every plant, so all of them are selected here
 * and signed once. Selection is the pure `plantListPhotoFallbackRules`; private
 * photos are signed in one capped batch by `useDiaryPhotoDisplayRows`, which
 * only signs the viewer's own paths.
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
  hasUsableProfilePhoto,
  plantListPhotoFallbackUrls,
  selectPlantListPhotoFallbackRows,
  type PlantListPhotoFallbackPlant,
} from "@/lib/plantListPhotoFallbackRules";

export interface PlantCardPhotoFallback {
  /** Plant id → display URL of its newest diary photo, profile photo or not. */
  newestByPlantId: ReadonlyMap<string, string>;
  /**
   * The same URLs, only for plants whose profile photo is missing or failed, for
   * `PlantPhoto fallbackSrc`. A card never shows one while its profile photo loads.
   */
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
  const newestRows = useMemo(() => {
    // Plants without a profile photo first: they have nothing else to show if
    // the signing cap is reached.
    const withoutProfile = plants.filter((plant) => !hasUsableProfilePhoto(plant, viewerUserId));
    const withProfile = plants.filter((plant) => hasUsableProfilePhoto(plant, viewerUserId));
    return selectPlantListPhotoFallbackRows({
      plants: [...withoutProfile, ...withProfile],
      diaryRows,
      viewerUserId,
      unavailableProfilePhotoPlantIds: new Set(plants.map((plant) => plant.id)),
    });
  }, [plants, diaryRows, viewerUserId]);
  const display = useDiaryPhotoDisplayRows(newestRows as ReadonlyArray<DiaryPhotoDisplayRow>);
  const newestByPlantId = useMemo(() => plantListPhotoFallbackUrls(display.rows), [display.rows]);
  const fallbackByPlantId = useMemo(() => {
    const urls = new Map<string, string>();
    for (const plant of plants) {
      const url = newestByPlantId.get(plant.id);
      const profileFailed = unavailableKeys.has(JSON.stringify([viewerUserId, plant.photo]));
      if (url && (profileFailed || !hasUsableProfilePhoto(plant, viewerUserId))) {
        urls.set(plant.id, url);
      }
    }
    return urls;
  }, [plants, newestByPlantId, unavailableKeys, viewerUserId]);

  return { newestByPlantId, fallbackByPlantId, noteProfileUnavailable };
}
