export type Point = { day: string; value: number };

export type TrendRead = {
  score: number | null;
  growth: number | null;
  direction: "rising" | "peaking" | "falling" | null;
  status: "new" | "rising" | "peaking" | "fading" | null;
  firstSeen: string | null;
  daysTrending: number | null;
  latestValue: number | null;
};

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length === 0) return 0;
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function readTrend(points: Point[], scoreFrom: "interest" | "relative"): TrendRead {
  const series = [...points].sort((a, b) => a.day.localeCompare(b.day));
  if (series.length === 0) {
    return {
      score: null,
      growth: null,
      direction: null,
      status: null,
      firstSeen: null,
      daysTrending: null,
      latestValue: null,
    };
  }

  const values = series.map((point) => point.value);
  const latestValue = values[values.length - 1] ?? null;
  const last7 = values.slice(-7);
  const prev7 = values.slice(-14, -7);
  const recentAvg = average(last7);
  const prevAvg = average(prev7);
  const growth =
    recentAvg !== null && prevAvg !== null && prevAvg > 0 ? (recentAvg - prevAvg) / prevAvg : null;

  const window = values.slice(-30);
  const peak = Math.max(...window);
  let direction: TrendRead["direction"] = "peaking";
  if (growth !== null && growth >= 0.12) direction = "rising";
  else if (growth !== null && growth <= -0.12) direction = "falling";
  else if (latestValue !== null && peak > 0 && latestValue >= peak * 0.85) direction = "peaking";
  else if (growth !== null && growth < 0) direction = "falling";

  const baseline = median(values);
  const threshold = Math.max(baseline, peak * 0.25);
  let runStart: string | null = null;
  let runEnd: string | null = null;
  let gap = 0;
  for (let i = series.length - 1; i >= 0; i -= 1) {
    const elevated = series[i].value >= threshold && series[i].value > 0;
    if (elevated) {
      runStart = series[i].day;
      if (!runEnd) runEnd = series[i].day;
      gap = 0;
    } else if (runStart) {
      gap += 1;
      if (gap > 2) break;
    }
  }
  const firstSeen = runStart ?? series[0]?.day ?? null;
  const lastDay = runEnd ?? series[series.length - 1]?.day ?? null;
  const daysTrending =
    firstSeen && lastDay
      ? Math.max(1, Math.round((Date.parse(`${lastDay}T00:00:00Z`) - Date.parse(`${firstSeen}T00:00:00Z`)) / 86400000) + 1)
      : null;

  let score: number | null = null;
  if (recentAvg !== null) {
    if (scoreFrom === "interest") score = Math.round(recentAvg);
    else {
      const max = Math.max(...values, 1);
      score = Math.round((recentAvg / max) * 100);
    }
  }

  let status: TrendRead["status"] = "peaking";
  if (daysTrending !== null && daysTrending <= 7 && direction !== "falling") status = "new";
  else if (direction === "rising") status = "rising";
  else if (direction === "falling") status = "fading";
  else status = "peaking";

  return { score, growth, direction, status, firstSeen, daysTrending, latestValue };
}

export function sparkline(points: Point[], count = 30): Point[] {
  return [...points].sort((a, b) => a.day.localeCompare(b.day)).slice(-count);
}
