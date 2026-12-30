/**
 * Signed-in CSV import row preview paging.
 * The list stays bounded so a large export does not mount every row.
 */
export const CSV_IMPORT_ROW_PREVIEW_PAGE_SIZE = 50;

export const CSV_IMPORT_ROW_PREVIEW_PREV_LABEL = "Previous rows";
export const CSV_IMPORT_ROW_PREVIEW_NEXT_LABEL = "Next rows";

export function csvImportRowPreviewRangeLabel(
  startRow: number,
  endRow: number,
  totalRows: number,
): string {
  return `Rows ${startRow}–${endRow} of ${totalRows}`;
}
