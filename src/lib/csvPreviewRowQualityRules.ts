/**
 * Per-row quality for CSV preview, derived from saturated-run row indexes
 * already attached by the existing detector. This module does not find runs.
 */
import {
  CSV_PREVIEW_ROW_QUALITY_OK,
  CSV_PREVIEW_ROW_QUALITY_SUSPECT,
  type CsvPreviewRowQuality,
} from "@/constants/csvPreviewRowQualityCopy";

export interface CsvPreviewSaturatedRunFlag {
  code: string;
  rowIndexes?: readonly number[];
}

export function csvPreviewFileRowQuality(
  flags: readonly CsvPreviewSaturatedRunFlag[],
  fileRowIndex: number,
): CsvPreviewRowQuality {
  const suspect = flags.some(
    (flag) =>
      flag.code === "saturated_reading_run" &&
      Array.isArray(flag.rowIndexes) &&
      flag.rowIndexes.includes(fileRowIndex),
  );
  return suspect ? CSV_PREVIEW_ROW_QUALITY_SUSPECT : CSV_PREVIEW_ROW_QUALITY_OK;
}

export function csvPreviewImportRowQuality(
  suspectRowNumbers: ReadonlySet<number>,
  rowNumber: number,
): CsvPreviewRowQuality {
  return suspectRowNumbers.has(rowNumber)
    ? CSV_PREVIEW_ROW_QUALITY_SUSPECT
    : CSV_PREVIEW_ROW_QUALITY_OK;
}
