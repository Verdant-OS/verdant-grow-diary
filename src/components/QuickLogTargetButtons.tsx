import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  quickLogTargetButtonScrollTop,
  type QuickLogTargetButtonRow,
} from "@/lib/quickLogTargetButtonRules";

interface QuickLogTargetButtonsProps {
  row: QuickLogTargetButtonRow;
  disabled?: boolean;
  onSelect: (key: string) => void;
}

/**
 * One tap to log for the whole tent or for one plant in it. Presenter only:
 * which buttons exist and which one is pressed come from the rules module.
 * Names wrap instead of being cut, so two long names stay tellable apart.
 */
export function QuickLogTargetButtons({ row, disabled, onSelect }: QuickLogTargetButtonsProps) {
  const headingId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const selectedKey = row.buttons.find((button) => button.selected)?.key ?? null;

  // A full tent scrolls inside its own box. Show the pressed button without
  // moving the sheet or the focus.
  useEffect(() => {
    const box = boxRef.current;
    const item = box?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!box || !item) return;
    box.scrollTop = quickLogTargetButtonScrollTop({
      scrollTop: box.scrollTop,
      viewHeight: box.clientHeight,
      itemTop: item.offsetTop,
      itemHeight: item.offsetHeight,
    });
  }, [selectedKey, row.tentId]);

  return (
    <div
      role="group"
      aria-labelledby={headingId}
      data-testid="qlv2-target-buttons"
      className="space-y-1.5"
    >
      <p id={headingId} className="text-sm font-medium break-words">
        {row.heading}
      </p>
      <div
        ref={boxRef}
        className="relative -mx-1 flex max-h-44 flex-wrap gap-2 overflow-y-auto px-1 py-1"
      >
        {row.buttons.map((button) => (
          <Button
            key={button.key}
            type="button"
            variant={button.selected ? "default" : "outline"}
            aria-pressed={button.selected}
            disabled={disabled}
            data-testid="qlv2-target-button"
            className={`h-auto min-h-11 max-w-full touch-manipulation whitespace-normal text-left break-words${
              button.selected ? " border border-primary" : ""
            }`}
            onClick={() => onSelect(button.key)}
          >
            {button.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
