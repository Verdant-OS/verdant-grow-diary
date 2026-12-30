import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useReadTimedOut } from "@/hooks/useReadTimedOut";

const WAIT = 10_000;
const mount = (pending = true, scope = "tent-1") =>
  renderHook(({ pending, scope }) => useReadTimedOut(pending, scope, WAIT), {
    initialProps: { pending, scope },
  });
const pass = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("useReadTimedOut", () => {
  it("turns true only once the read has been pending for the whole wait", () => {
    const { result } = mount();
    pass(WAIT - 1);
    expect(result.current).toBe(false);
    pass(1);
    expect(result.current).toBe(true);
  });

  it("clears when a late answer arrives, and waits in full for the next read", () => {
    const { result, rerender } = mount();
    pass(WAIT);
    rerender({ pending: false, scope: "tent-1" });
    expect(result.current).toBe(false);
    rerender({ pending: true, scope: "tent-1" });
    expect(result.current).toBe(false);
    pass(WAIT);
    expect(result.current).toBe(true);
  });

  it("starts over for another record", () => {
    const { result, rerender } = mount();
    pass(WAIT);
    rerender({ pending: true, scope: "tent-2" });
    expect(result.current).toBe(false);
    pass(WAIT - 1);
    expect(result.current).toBe(false);
    pass(1);
    expect(result.current).toBe(true);
  });

  it("never times out a read that is not pending", () => {
    const { result } = mount(false);
    pass(WAIT * 3);
    expect(result.current).toBe(false);
  });
});
