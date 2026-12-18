export type PushRegistrationState = "pending" | "registered" | "failed";

export const PUSH_TOKEN_RETRY_DELAYS = [2000, 5000, 15000, 30000] as const;

/** Session-owned, bounded retries. No token is stored outside this closure. */
export function createPushTokenSync(options: {
  save: (token: string) => Promise<boolean>;
  status?: (state: PushRegistrationState) => void;
  schedule?: (callback: () => void, delay: number) => ReturnType<typeof setTimeout>;
  cancel?: (timer: ReturnType<typeof setTimeout>) => void;
}) {
  const schedule = options.schedule ?? setTimeout;
  const cancel = options.cancel ?? clearTimeout;
  let token: string | null = null;
  let busy = false;
  let disposed = false;
  let retry = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let rerunRequested = false;
  const clear = () => {
    if (timer !== undefined) cancel(timer);
    timer = undefined;
  };
  const run = async () => {
    if (disposed || !token) return;
    if (busy) { rerunRequested = true; return; }
    rerunRequested = false;
    busy = true;
    const sending = token;
    options.status?.("pending");
    let saved = false;
    try { saved = await options.save(sending); } catch { /* retry below */ }
    busy = false;
    if (disposed) return;
    if (sending !== token || rerunRequested) { void run(); return; }
    options.status?.(saved ? "registered" : "failed");
    if (!saved && retry < PUSH_TOKEN_RETRY_DELAYS.length) {
      timer = schedule(() => { timer = undefined; void run(); }, PUSH_TOKEN_RETRY_DELAYS[retry++]);
    }
  };
  return {
    setToken(value: string) {
      if (disposed || !value) return;
      token = value;
      retry = 0;
      clear();
      void run();
    },
    retry() { if (!disposed) { retry = 0; clear(); void run(); } },
    dispose() { disposed = true; token = null; clear(); },
  };
}
