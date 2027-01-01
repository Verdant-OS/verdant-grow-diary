/**
 * Save and focus state for the Action Queue decision pop-ups.
 *
 * No I/O: the page owns the request. This tracks which confirm is still
 * waiting, so a double tap sends one request, a failed save keeps the pop-up
 * and its note, and an answer that arrives after the pop-up was closed never
 * closes or marks a newer one.
 */
import { useEffect, useRef, useState } from "react";
import {
  actionDecisionFrameStyle,
  type ActionDecisionFrameStyle,
} from "@/lib/actionDecisionDialogFrameRules";

export function useActionDecisionDialog(open: boolean) {
  const lastAttemptRef = useRef(0);
  const waitingAttemptRef = useRef<number | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const noteRef = useRef<HTMLTextAreaElement | null>(null);
  const [saving, setSaving] = useState(false);
  const [failureMessage, setFailureMessage] = useState<string | null>(null);
  const [frameStyle, setFrameStyle] = useState<ActionDecisionFrameStyle | undefined>(undefined);

  useEffect(() => {
    const viewport = typeof window === "undefined" ? null : window.visualViewport;
    if (!open || !viewport) {
      setFrameStyle(undefined);
      return;
    }
    const update = () => {
      const next = actionDecisionFrameStyle({
        layoutHeight: window.innerHeight,
        visualHeight: viewport.height,
        visualOffsetTop: viewport.offsetTop,
        scale: viewport.scale,
      });
      setFrameStyle((current) =>
        current?.top === next?.top && current?.maxHeight === next?.maxHeight ? current : next,
      );
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [open]);

  // The note can end up below the fold once the keyboard shrinks the pop-up.
  useEffect(() => {
    const note = noteRef.current;
    if (!frameStyle || !note || document.activeElement !== note) return;
    note.scrollIntoView?.({ block: "nearest" });
  }, [frameStyle]);

  function isWaiting(attempt: number | null): attempt is number {
    return attempt !== null && waitingAttemptRef.current === attempt;
  }

  return {
    saving,
    failureMessage,
    titleRef,
    noteRef,
    /** Call when the pop-up opens, so closing can return focus. */
    rememberOpener() {
      const active = document.activeElement;
      openerRef.current = active instanceof HTMLElement ? active : null;
    },
    /** Starts one save attempt, or returns null while another is waiting. */
    begin(): number | null {
      if (waitingAttemptRef.current !== null) return null;
      lastAttemptRef.current += 1;
      waitingAttemptRef.current = lastAttemptRef.current;
      setFailureMessage(null);
      setSaving(true);
      return lastAttemptRef.current;
    },
    /** The attempt still waiting in the open pop-up, if any. */
    waitingAttempt(): number | null {
      return waitingAttemptRef.current;
    },
    isWaiting,
    /** Shows the failure in the pop-up. False when that pop-up is gone. */
    fail(attempt: number | null, message: string): boolean {
      if (!isWaiting(attempt)) return false;
      waitingAttemptRef.current = null;
      setSaving(false);
      setFailureMessage(message);
      return true;
    },
    /** Forgets the attempt when the pop-up closes. Never stops the request. */
    reset() {
      waitingAttemptRef.current = null;
      setSaving(false);
      setFailureMessage(null);
    },
    contentProps: {
      style: frameStyle,
      // First focus on the title: focusing the note would open a phone
      // keyboard over the summary.
      onOpenAutoFocus(event: Event) {
        event.preventDefault();
        titleRef.current?.focus();
      },
      // These pop-ups have no Radix trigger, so Radix would drop focus.
      onCloseAutoFocus(event: Event) {
        event.preventDefault();
        openerRef.current?.focus();
        openerRef.current = null;
      },
    },
  };
}
