import {
  csvPreviewRowQualityAriaLabel,
  type CsvPreviewRowQuality,
} from "@/constants/csvPreviewRowQualityCopy";

interface CsvPreviewRowQualityLabelProps {
  quality: CsvPreviewRowQuality;
  testId: string;
}

export function CsvPreviewRowQualityLabel({ quality, testId }: CsvPreviewRowQualityLabelProps) {
  return (
    <span
      data-testid={testId}
      aria-label={csvPreviewRowQualityAriaLabel(quality)}
      className={
        quality === "suspect"
          ? "rounded border border-amber-500/50 bg-amber-500/10 px-1.5 py-0.5 text-xs font-medium text-amber-200"
          : "rounded border border-border px-1.5 py-0.5 text-xs text-muted-foreground"
      }
    >
      {quality}
    </span>
  );
}
