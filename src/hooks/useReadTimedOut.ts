/**
 * True once a read has stayed pending for `timeoutMs`. It only changes what a
 * surface says: the request is not cancelled, and a late answer still shows.
 * `scopeKey` restarts the wait when the read moves to another record.
 */
import { useEffect, useState } from "react";

export function useReadTimedOut(pending: boolean, scopeKey: string, timeoutMs: number): boolean {
  const [expiredKey, setExpiredKey] = useState<string | null>(null);
  useEffect(() => {
    if (!pending) return;
    const id = window.setTimeout(() => setExpiredKey(scopeKey), timeoutMs);
    return () => {
      window.clearTimeout(id);
      setExpiredKey(null);
    };
  }, [pending, scopeKey, timeoutMs]);
  return pending && expiredKey === scopeKey;
}
