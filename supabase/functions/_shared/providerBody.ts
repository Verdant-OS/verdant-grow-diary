// Apply the existing provider deadline through body completion, including custom transports.
function providerAbortError(): DOMException {
  return new DOMException("The operation was aborted.", "AbortError");
}

export function readJsonUntilAbort(
  response: Response,
  signal: AbortSignal,
  read: () => Promise<unknown> = () => response.json(),
): Promise<unknown> {
  if (signal.aborted) {
    response.body?.cancel().catch(() => undefined);
    return Promise.reject(providerAbortError());
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (settle: () => void) => {
      if (settled) return;
      settled = true;
      signal.removeEventListener("abort", onAbort);
      settle();
    };
    const onAbort = () => {
      response.body?.cancel().catch(() => undefined);
      finish(() => reject(providerAbortError()));
    };
    signal.addEventListener("abort", onAbort, { once: true });
    read().then(
      (value) => finish(() => resolve(value)),
      (error) => finish(() => reject(error)),
    );
  });
}
