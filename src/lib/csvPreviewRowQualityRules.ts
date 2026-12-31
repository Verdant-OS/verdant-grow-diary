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

const SUSPECT_FLAG_CODES = new Set(["saturated_reading_run", "humidity_stuck", "vwc_stuck"]);

/** 0-based file row indexes the existing detector already marked as a saturated run. */
export function csvPreviewSuspectFileRowIndexes(
  flags: readonly CsvPreviewSaturatedRunFlag[],
): Set<number> {
  const indexes = new Set<number>();
  for (const flag of flags) {
    if (!SUSPECT_FLAG_CODES.has(flag.code) || !Array.isArray(flag.rowIndexes)) continue;
    for (const index of flag.rowIndexes) indexes.add(index);
  }
  return indexes;
}

export function csvPreviewFileRowQuality(
  flags: readonly CsvPreviewSaturatedRunFlag[],
  fileRowIndex: number,
): CsvPreviewRowQuality {
  return csvPreviewFileRowQualityFromIndexes(csvPreviewSuspectFileRowIndexes(flags), fileRowIndex);
}

export function csvPreviewFileRowQualityFromIndexes(
  suspectIndexes: ReadonlySet<number>,
  fileRowIndex: number,
): CsvPreviewRowQuality {
  return suspectIndexes.has(fileRowIndex)
    ? CSV_PREVIEW_ROW_QUALITY_SUSPECT
    : CSV_PREVIEW_ROW_QUALITY_OK;
}

export function csvPreviewImportRowQuality(
  suspectRowNumbers: ReadonlySet<number>,
  rowNumber: number,
): CsvPreviewRowQuality {
  return suspectRowNumbers.has(rowNumber)
    ? CSV_PREVIEW_ROW_QUALITY_SUSPECT
    : CSV_PREVIEW_ROW_QUALITY_OK;
}
