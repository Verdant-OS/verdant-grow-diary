/**
 * Visible per-row quality copy for CSV import preview.
 * Labels are text, not color alone.
 */
export const CSV_PREVIEW_ROW_QUALITY_OK = "ok" as const;
export const CSV_PREVIEW_ROW_QUALITY_SUSPECT = "suspect" as const;

export type CsvPreviewRowQuality =
  typeof CSV_PREVIEW_ROW_QUALITY_OK | typeof CSV_PREVIEW_ROW_QUALITY_SUSPECT;

export function csvPreviewRowQualityAriaLabel(quality: CsvPreviewRowQuality): string {
  return `Row quality: ${quality}`;
}
