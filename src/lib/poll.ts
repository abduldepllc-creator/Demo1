const BUSY = 3000;
const IDLE = 15_000;
const signs = ["pointerdown", "pointermove", "keydown", "scroll"] as const;

/**
 * Asks the server again and again: every 3 seconds while the visitor is doing
 * something, every 15 seconds when the page just stands open, and not at all
 * in a hidden tab. Returning to the tab asks at once.
 */
export function poll(ask: () => Promise<void>, busy = BUSY) {
  let stopped = false;
  let asking = false;
  let activeAt = Date.now();
  let timer: ReturnType<typeof setTimeout>;

  async function run() {
    clearTimeout(timer);
    if (stopped || asking) return;
    if (!document.hidden) {
      asking = true;
      // Offline or a slow server: try again next time.
      await ask().catch(() => {});
      asking = false;
    }
    if (!stopped) timer = setTimeout(run, Date.now() - activeAt < 60_000 ? busy : IDLE);
  }
  function onActive() {
    const idle = Date.now() - activeAt >= 60_000;
    activeAt = Date.now();
    if (idle) void run();
  }
  function onVisible() {
    if (document.hidden) return;
    activeAt = Date.now();
    void run();
  }

  // Not in the first moments, when the page has more important things to do.
  timer = setTimeout(run, 2500);
  for (const sign of signs) window.addEventListener(sign, onActive, { passive: true });
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    stopped = true;
    clearTimeout(timer);
    for (const sign of signs) window.removeEventListener(sign, onActive);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
