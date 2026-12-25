/**
 * QuickLogFeedingForm — presenter for the Quick Log structured feeding
 * surface. All business logic lives in `quickLogFeedingFormViewModel.ts`.
 *
 * Renders: required nutrient line + at least one product row, with a
 * progressive-disclosure "Metrics" section for optional pH/EC/runoff/water
 * temperature/note. No data fetching, no Supabase, no writers.
 */
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";
import {
  FEEDING_FORM_PRODUCT_CAP,
  addFeedingProductRow,
  feedingProductUnitDisplay,
  feedingProductUnitFromInput,
  removeFeedingProductRow,
  type FeedingEcFieldKey,
  type QuickLogFeedingFormState,
} from "@/lib/quickLogFeedingFormViewModel";
import {
  buildFeedingReview,
  FEEDING_REVIEW_TITLE,
  FEEDING_REVIEW_DEFAULTS_FLAG,
  FEEDING_REVIEW_NEEDS_INPUT,
} from "@/lib/quickLogFeedingReviewViewModel";
import {
  buildEcCompensationPreview,
  EC_COMPENSATION_PREVIEW_DISCLAIMER,
} from "@/lib/ecCompensationPreviewViewModel";
import { updateEcPpm500Pair, type EcPpm500EditSource } from "@/lib/ecPpm500PairRules";
import {
  DEFAULT_FEEDING_ENTRY_UNIT,
  feedingEntryDisplayText,
  feedingEntryToCanonicalMlText,
  feedingSavesAsMlAmount,
} from "@/lib/quickLogFeedingVolumeUnitRules";
import { WATER_ENTRY_UNITS, type WaterEntryUnit } from "@/lib/quickLogWaterVolumeUnitRules";
import {
  loadPickedWaterVolumeEntryUnit,
  saveWaterVolumeEntryUnit,
} from "@/lib/waterVolumeEntryUnitPreference";
import {
  feedVolumeFieldLabel,
  feedVolumePlaceholder,
} from "@/constants/quickLogFeedingVolumeUnitCopy";
import {
  runoffFieldLabel,
  savesAsMlCopy,
  WATER_ENTRY_UNIT_GROUP_LABEL,
  WATER_ENTRY_UNIT_LABELS,
} from "@/constants/quickLogWaterVolumeUnitCopy";
import { useTemperatureUnitPreference } from "@/hooks/useTemperatureUnitPreference";
import {
  fahrenheitToCelsius,
  getTemperatureUnitSymbol,
  type TemperatureUnitPreference,
} from "@/lib/temperatureUnitPreference";

const PLAIN_TEMP_INPUT = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

/**
 * Convert the grower-typed water temperature (entered in the active
 * preference unit) into a canonical-°C string EXACTLY ONCE for the
 * review/EC-preview consumers, which interpret their input as °C.
 * Blank stays blank and non-numeric text passes through unchanged so
 * the existing validators keep rejecting it with their original reasons.
 */
function typedTempToCelsiusInput(raw: string, unit: TemperatureUnitPreference): string {
  if (unit !== "fahrenheit") return raw;
  const trimmed = raw.trim();
  if (trimmed === "" || !PLAIN_TEMP_INPUT.test(trimmed)) return raw;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return raw;
  return String(Math.round(fahrenheitToCelsius(parsed) * 100) / 100);
}

interface Props {
  value: QuickLogFeedingFormState;
  onChange: (next: QuickLogFeedingFormState) => void;
  disabled?: boolean;
  defaultsApplied?: boolean;
  /**
   * The temperatureUnit pinned at the moment the grower started typing the
   * Water temperature draft (set by the parent QuickLogV2Sheet). Falls back
   * to the live preference when no draft is in progress, so this preview
   * always agrees with what the write seam will actually save.
   */
  entryTemperatureUnit?: TemperatureUnitPreference;
  /** Live EC field errors (#2159), shown under each EC input. */
  ecFieldErrors?: Partial<Record<FeedingEcFieldKey, string>>;
  /** Inline water-temperature band message. Null when the typed value is acceptable. */
  waterTemperatureError?: string | null;
}

export default function QuickLogFeedingForm({
  value,
  onChange,
  disabled,
  defaultsApplied = false,
  entryTemperatureUnit,
  ecFieldErrors = {},
  waterTemperatureError = null,
}: Props) {
  const temperatureUnit = useTemperatureUnitPreference();
  // Display-side canonicalization only: the write seam converts from the
  // raw typed value itself (QuickLogV2Sheet), never from this derived copy,
  // so no value is ever converted twice. Uses the entry-pinned unit (when
  // available) so this preview never disagrees with what will be saved.
  const canonicalWaterTempC = typedTempToCelsiusInput(
    value.waterTempC,
    entryTemperatureUnit ?? temperatureUnit,
  );

  const setField = <K extends keyof QuickLogFeedingFormState>(
    k: K,
    v: QuickLogFeedingFormState[K],
  ) => onChange({ ...value, [k]: v });

  // Water and Feed share the unit the grower last picked on this device. The
  // form's own unit wins once set, so a draft keeps the unit it was typed in.
  const [rememberedUnit, setRememberedUnit] = useState<WaterEntryUnit>(
    () => loadPickedWaterVolumeEntryUnit() ?? DEFAULT_FEEDING_ENTRY_UNIT,
  );
  const unit = value.volumeEntryUnit ?? rememberedUnit;
  const volumeText = feedingEntryDisplayText(value.volumeEntryText, value.volumeMl, unit);
  const runoffText = feedingEntryDisplayText(value.runoffEntryText, value.runoffMl, unit);
  const savedVolumeMl = unit === "ml" ? null : feedingSavesAsMlAmount(value.volumeMl);
  const savedRunoffMl = unit === "ml" ? null : feedingSavesAsMlAmount(value.runoffMl);

  // Same rule as Water: typed text is read in the newly chosen unit; an amount
  // that was never typed here (an older draft, a restored save) keeps its ml.
  const chooseUnit = (next: WaterEntryUnit) => {
    saveWaterVolumeEntryUnit(next);
    setRememberedUnit(next);
    onChange({
      ...value,
      volumeEntryUnit: next,
      volumeMl:
        value.volumeEntryText === undefined
          ? value.volumeMl
          : feedingEntryToCanonicalMlText(value.volumeEntryText, next),
      runoffMl:
        value.runoffEntryText === undefined
          ? value.runoffMl
          : feedingEntryToCanonicalMlText(value.runoffEntryText, next),
    });
  };
  const setVolumeText = (text: string) =>
    onChange({
      ...value,
      volumeEntryUnit: unit,
      volumeEntryText: text,
      volumeMl: feedingEntryToCanonicalMlText(text, unit),
    });
  const setRunoffText = (text: string) =>
    onChange({
      ...value,
      volumeEntryUnit: unit,
      runoffEntryText: text,
      runoffMl: feedingEntryToCanonicalMlText(text, unit),
    });

  const setProductField = (
    idx: number,
    patch: Partial<QuickLogFeedingFormState["products"][number]>,
  ) => {
    const next = value.products.map((row, i) => (i === idx ? { ...row, ...patch } : row));
    onChange({ ...value, products: next });
  };

  const setEcPpmPair = (
    ecKey: "ecIn" | "ecOut" | "runoffEc",
    ppmKey: "ppmIn" | "ppmOut" | "runoffPpm",
    source: EcPpm500EditSource,
    raw: string,
  ) => {
    const pair = updateEcPpm500Pair(source, raw);
    onChange({ ...value, [ecKey]: pair.ec, [ppmKey]: pair.ppm });
  };

  // The review is a display surface: show the grower's own typed value in
  // their active unit, not the canonical-°C conversion (that's only for
  // the save payload and the EC-compensation preview below). Uses the
  // entry-pinned unit (when a draft is in progress) so the label never
  // disagrees with what the write seam will actually save — mirrors
  // canonicalWaterTempC above.
  const entryTemperatureUnitSymbol = getTemperatureUnitSymbol(
    entryTemperatureUnit ?? temperatureUnit,
  );
  const review = buildFeedingReview(
    value,
    defaultsApplied,
    entryTemperatureUnit ?? temperatureUnit,
  );

  return (
    <div className="space-y-4" data-testid="qlv2-feeding-form">
      <div>
        <Label htmlFor="qlv2-feed-line">Nutrient line</Label>
        <Input
          id="qlv2-feed-line"
          value={value.lineId}
          disabled={disabled}
          aria-describedby="qlv2-feed-line-help"
          onChange={(e) => setField("lineId", e.target.value)}
          placeholder="e.g. veg-week-3"
        />
        <p id="qlv2-feed-line-help" className="mt-1 text-sm text-muted-foreground">
          Required. Use a short label you can recognize later.
        </p>
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="qlv2-feed-volume">{feedVolumeFieldLabel(unit)}</Label>
          <div
            className="flex gap-1"
            role="group"
            aria-label={WATER_ENTRY_UNIT_GROUP_LABEL}
            data-testid="qlv2-feed-volume-unit"
          >
            {WATER_ENTRY_UNITS.map((option) => (
              <Button
                key={option}
                type="button"
                size="sm"
                variant={option === unit ? "default" : "outline"}
                aria-pressed={option === unit}
                disabled={disabled}
                data-testid={`qlv2-feed-volume-unit-${option}`}
                onClick={() => chooseUnit(option)}
              >
                {WATER_ENTRY_UNIT_LABELS[option]}
              </Button>
            ))}
          </div>
        </div>
        <Input
          id="qlv2-feed-volume"
          inputMode="decimal"
          value={volumeText}
          disabled={disabled}
          aria-describedby={
            savedVolumeMl
              ? "qlv2-feed-volume-help qlv2-feed-volume-saves-as"
              : "qlv2-feed-volume-help"
          }
          onChange={(e) => setVolumeText(e.target.value)}
          placeholder={feedVolumePlaceholder(unit)}
        />
        {savedVolumeMl ? (
          <p
            id="qlv2-feed-volume-saves-as"
            data-testid="qlv2-feed-volume-saves-as"
            className="mt-1 text-xs text-muted-foreground"
          >
            {savesAsMlCopy(savedVolumeMl)}
          </p>
        ) : null}
        <p id="qlv2-feed-volume-help" className="mt-1 text-sm text-muted-foreground">
          Required. Record the total nutrient solution delivered to this target.
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label>Products</Label>
          <span className="text-xs text-muted-foreground">
            {value.products.length}/{FEEDING_FORM_PRODUCT_CAP}
          </span>
        </div>
        {value.products.map((row, idx) => (
          <div
            key={idx}
            className="grid grid-cols-[minmax(0,1fr)_72px_78px_auto] gap-2"
            data-testid={`qlv2-feed-product-row-${idx}`}
          >
            <Input
              aria-label={`Product ${idx + 1} name`}
              value={row.name}
              disabled={disabled}
              onChange={(e) => setProductField(idx, { name: e.target.value })}
              placeholder="Product"
            />
            <Input
              aria-label={`Product ${idx + 1} amount`}
              inputMode="decimal"
              value={row.amount}
              disabled={disabled}
              onChange={(e) => setProductField(idx, { amount: e.target.value })}
              placeholder="Amount"
            />
            <Input
              aria-label={`Product ${idx + 1} unit`}
              value={feedingProductUnitDisplay(row.unit)}
              disabled={disabled}
              onChange={(e) =>
                setProductField(idx, { unit: feedingProductUnitFromInput(e.target.value) })
              }
              placeholder="Unit"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={disabled || value.products.length <= 1}
              aria-label={`Remove product ${idx + 1}`}
              onClick={() => setField("products", removeFeedingProductRow(value.products, idx))}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            At least one product is required. Add each part of the mix separately.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || value.products.length >= FEEDING_FORM_PRODUCT_CAP}
            onClick={() => setField("products", addFeedingProductRow(value.products))}
          >
            <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
            Add product
          </Button>
        </div>
      </div>

      <details className="rounded-md border border-border p-3">
        <summary className="cursor-pointer text-sm font-medium">Optional metrics</summary>
        <p id="qlv2-feed-ec-ppm-help" className="mt-2 text-xs text-muted-foreground">
          PPM uses the 500 scale. Enter either value and Verdant fills the other: PPM ÷ 500 = EC; EC
          × 500 = PPM. Canonical EC is saved in mS/cm.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <Label htmlFor="qlv2-feed-ph">pH</Label>
            <Input
              id="qlv2-feed-ph"
              inputMode="decimal"
              value={value.ph}
              disabled={disabled}
              onChange={(e) => setField("ph", e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="qlv2-feed-ec-in">EC in</Label>
            <Input
              id="qlv2-feed-ec-in"
              inputMode="decimal"
              value={value.ecIn}
              disabled={disabled}
              aria-invalid={Boolean(ecFieldErrors.ecIn) || undefined}
              aria-describedby={
                ecFieldErrors.ecIn
                  ? "qlv2-feed-ec-ppm-help qlv2-feed-ec-in-error"
                  : "qlv2-feed-ec-ppm-help"
              }
              onChange={(e) => setEcPpmPair("ecIn", "ppmIn", "ec", e.target.value)}
            />
            {ecFieldErrors.ecIn && (
              <p
                id="qlv2-feed-ec-in-error"
                data-testid="qlv2-feed-ec-in-error"
                className="mt-1 text-sm text-destructive"
                role="alert"
              >
                {ecFieldErrors.ecIn}
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="qlv2-feed-ppm-in">PPM in (500 scale)</Label>
            <Input
              id="qlv2-feed-ppm-in"
              inputMode="decimal"
              value={value.ppmIn}
              disabled={disabled}
              aria-invalid={Boolean(ecFieldErrors.ppmIn) || undefined}
              aria-describedby={
                ecFieldErrors.ppmIn
                  ? "qlv2-feed-ec-ppm-help qlv2-feed-ppm-in-error"
                  : "qlv2-feed-ec-ppm-help"
              }
              onChange={(e) => setEcPpmPair("ecIn", "ppmIn", "ppm", e.target.value)}
            />
            {ecFieldErrors.ppmIn && (
              <p
                id="qlv2-feed-ppm-in-error"
                data-testid="qlv2-feed-ppm-in-error"
                className="mt-1 text-sm text-destructive"
                role="alert"
              >
                {ecFieldErrors.ppmIn}
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="qlv2-feed-ec-out">EC out</Label>
            <Input
              id="qlv2-feed-ec-out"
              inputMode="decimal"
              value={value.ecOut}
              disabled={disabled}
              aria-invalid={Boolean(ecFieldErrors.ecOut) || undefined}
              aria-describedby={
                ecFieldErrors.ecOut
                  ? "qlv2-feed-ec-ppm-help qlv2-feed-ec-out-error"
                  : "qlv2-feed-ec-ppm-help"
              }
              onChange={(e) => setEcPpmPair("ecOut", "ppmOut", "ec", e.target.value)}
            />
            {ecFieldErrors.ecOut && (
              <p
                id="qlv2-feed-ec-out-error"
                data-testid="qlv2-feed-ec-out-error"
                className="mt-1 text-sm text-destructive"
                role="alert"
              >
                {ecFieldErrors.ecOut}
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="qlv2-feed-ppm-out">PPM out (500 scale)</Label>
            <Input
              id="qlv2-feed-ppm-out"
              inputMode="decimal"
              value={value.ppmOut}
              disabled={disabled}
              aria-invalid={Boolean(ecFieldErrors.ppmOut) || undefined}
              aria-describedby={
                ecFieldErrors.ppmOut
                  ? "qlv2-feed-ec-ppm-help qlv2-feed-ppm-out-error"
                  : "qlv2-feed-ec-ppm-help"
              }
              onChange={(e) => setEcPpmPair("ecOut", "ppmOut", "ppm", e.target.value)}
            />
            {ecFieldErrors.ppmOut && (
              <p
                id="qlv2-feed-ppm-out-error"
                data-testid="qlv2-feed-ppm-out-error"
                className="mt-1 text-sm text-destructive"
                role="alert"
              >
                {ecFieldErrors.ppmOut}
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="qlv2-feed-runoff-ml">{runoffFieldLabel(unit)}</Label>
            <Input
              id="qlv2-feed-runoff-ml"
              inputMode="decimal"
              value={runoffText}
              disabled={disabled}
              aria-describedby={savedRunoffMl ? "qlv2-feed-runoff-saves-as" : undefined}
              onChange={(e) => setRunoffText(e.target.value)}
            />
            {savedRunoffMl ? (
              <p
                id="qlv2-feed-runoff-saves-as"
                data-testid="qlv2-feed-runoff-saves-as"
                className="mt-1 text-xs text-muted-foreground"
              >
                {savesAsMlCopy(savedRunoffMl)}
              </p>
            ) : null}
          </div>
          <div>
            <Label htmlFor="qlv2-feed-runoff-ph">Runoff pH</Label>
            <Input
              id="qlv2-feed-runoff-ph"
              inputMode="decimal"
              value={value.runoffPh}
              disabled={disabled}
              onChange={(e) => setField("runoffPh", e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="qlv2-feed-runoff-ec">Runoff EC</Label>
            <Input
              id="qlv2-feed-runoff-ec"
              inputMode="decimal"
              value={value.runoffEc}
              disabled={disabled}
              aria-invalid={Boolean(ecFieldErrors.runoffEc) || undefined}
              aria-describedby={
                ecFieldErrors.runoffEc
                  ? "qlv2-feed-ec-ppm-help qlv2-feed-runoff-ec-error"
                  : "qlv2-feed-ec-ppm-help"
              }
              onChange={(e) => setEcPpmPair("runoffEc", "runoffPpm", "ec", e.target.value)}
            />
            {ecFieldErrors.runoffEc && (
              <p
                id="qlv2-feed-runoff-ec-error"
                data-testid="qlv2-feed-runoff-ec-error"
                className="mt-1 text-sm text-destructive"
                role="alert"
              >
                {ecFieldErrors.runoffEc}
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="qlv2-feed-runoff-ppm">Runoff PPM (500 scale)</Label>
            <Input
              id="qlv2-feed-runoff-ppm"
              inputMode="decimal"
              value={value.runoffPpm}
              disabled={disabled}
              aria-invalid={Boolean(ecFieldErrors.runoffPpm) || undefined}
              aria-describedby={
                ecFieldErrors.runoffPpm
                  ? "qlv2-feed-ec-ppm-help qlv2-feed-runoff-ppm-error"
                  : "qlv2-feed-ec-ppm-help"
              }
              onChange={(e) => setEcPpmPair("runoffEc", "runoffPpm", "ppm", e.target.value)}
            />
            {ecFieldErrors.runoffPpm && (
              <p
                id="qlv2-feed-runoff-ppm-error"
                data-testid="qlv2-feed-runoff-ppm-error"
                className="mt-1 text-sm text-destructive"
                role="alert"
              >
                {ecFieldErrors.runoffPpm}
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="qlv2-feed-water-temp">Water ({entryTemperatureUnitSymbol})</Label>
            <Input
              id="qlv2-feed-water-temp"
              inputMode="decimal"
              value={value.waterTempC}
              disabled={disabled}
              aria-invalid={Boolean(waterTemperatureError) || undefined}
              aria-describedby={waterTemperatureError ? "qlv2-feed-water-temp-error" : undefined}
              onChange={(e) => setField("waterTempC", e.target.value)}
            />
            {waterTemperatureError ? (
              <p
                id="qlv2-feed-water-temp-error"
                data-testid="qlv2-feed-water-temp-error"
                className="mt-1 text-sm text-destructive"
                role="alert"
              >
                {waterTemperatureError}
              </p>
            ) : null}
          </div>
        </div>
        <div className="mt-3">
          <Label htmlFor="qlv2-feed-note">Feeding note (optional)</Label>
          <Textarea
            id="qlv2-feed-note"
            value={value.note}
            maxLength={500}
            disabled={disabled}
            aria-describedby="qlv2-feed-note-help qlv2-feed-note-count"
            onChange={(e) => setField("note", e.target.value)}
            onInput={(e) => setField("note", (e.currentTarget as HTMLTextAreaElement).value)}
            onCompositionEnd={(e) =>
              setField("note", (e.currentTarget as HTMLTextAreaElement).value)
            }
            onBlur={(e) => setField("note", e.currentTarget.value)}
            placeholder="Plant response, runoff observation, or anything unusual"
          />
          <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <p id="qlv2-feed-note-help">Keep observations factual and concise.</p>
            <p id="qlv2-feed-note-count" aria-live="polite">
              {value.note.length}/500
            </p>
          </div>
        </div>
      </details>

      <div className="rounded-md border border-border p-3" data-testid="qlv2-feeding-review">
        <h4 className="text-sm font-medium">{FEEDING_REVIEW_TITLE}</h4>
        {review.defaultsApplied && (
          <p
            className="mt-1 text-xs text-muted-foreground"
            data-testid="qlv2-feeding-review-defaults-flag"
          >
            {FEEDING_REVIEW_DEFAULTS_FLAG}
          </p>
        )}
        {review.needsInput ? (
          <p
            className="mt-2 text-sm text-muted-foreground"
            data-testid="qlv2-feeding-review-needs-input"
          >
            {FEEDING_REVIEW_NEEDS_INPUT}
          </p>
        ) : (
          <dl className="mt-2 space-y-1 text-sm">
            {review.lineLabel && (
              <div className="flex gap-2">
                <dt className="text-muted-foreground">Line:</dt>
                <dd className="font-medium">{review.lineLabel}</dd>
              </div>
            )}
            {review.productLabels.length > 0 && (
              <div className="flex gap-2">
                <dt className="text-muted-foreground">Products:</dt>
                <dd className="font-medium">
                  {review.productLabels.map((p) => p.display).join(", ")}
                </dd>
              </div>
            )}
            {review.optionalMetrics.map((m) => (
              <div key={m.label} className="flex gap-2">
                <dt className="text-muted-foreground">{m.label}:</dt>
                <dd className="font-medium">{m.value}</dd>
              </div>
            ))}
            {review.note && (
              <div className="flex gap-2">
                <dt className="text-muted-foreground">Note:</dt>
                <dd className="font-medium">{review.note}</dd>
              </div>
            )}
            <EcCompensationPreviewLine ec={value.ecIn} waterTempC={canonicalWaterTempC} />
          </dl>
        )}
      </div>
    </div>
  );
}

function EcCompensationPreviewLine({ ec, waterTempC }: { ec: string; waterTempC: string }) {
  const preview = buildEcCompensationPreview({
    ec,
    waterTempC,
    sourceLabel: "manual",
  });
  if (!preview.visible) return null;
  const toneClass =
    preview.tone === "review"
      ? "text-amber-600 dark:text-amber-400"
      : preview.tone === "unavailable"
        ? "text-muted-foreground"
        : "font-medium";
  return (
    <div
      className="flex flex-col gap-0.5 pt-1"
      data-testid="qlv2-feeding-ec-compensation-preview"
      data-tone={preview.tone}
    >
      <div className="flex gap-2">
        <dt className="text-muted-foreground">{preview.label}:</dt>
        <dd className={toneClass}>{preview.valueDisplay}</dd>
      </div>
      <p className="text-[11px] text-muted-foreground">
        {EC_COMPENSATION_PREVIEW_DISCLAIMER}
        {preview.hint ? ` — ${preview.hint}` : ""}
      </p>
    </div>
  );
}
