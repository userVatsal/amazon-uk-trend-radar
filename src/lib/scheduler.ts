import { refreshIfStale } from "./refresh";

const cache = globalThis as unknown as { trendScheduler?: boolean };

export function startScheduler(): void {
  if (cache.trendScheduler) return;
  cache.trendScheduler = true;
  const tick = () => {
    refreshIfStale().catch((error: unknown) => {
      console.error("daily refresh failed", error instanceof Error ? error.message : "unknown error");
    });
  };
  setTimeout(tick, 4000);
  setInterval(tick, 60 * 60 * 1000);
}
