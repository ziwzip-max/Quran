// Daily goal and streaks, from the per-day review counts the app already records.
export const GOAL_KEY = "al_hifz_goal";
export const GOAL_CHOICES = [3, 5, 10, 20, 50] as const;
export const DEFAULT_GOAL = 5;

export type DailyCounts = Record<string, number>;

const DAY = 24 * 3600 * 1000;

/** YYYY-MM-DD, the same format `recordDailyReview` uses. */
export function dayKey(ms: number): string {
  return new Date(ms).toISOString().split("T")[0];
}

export interface StreakInfo {
  current: number;
  best: number;
}

/** Consecutive days with at least `goal` verses reviewed. Today may still be in progress and does not break the streak. */
export function streaks(counts: DailyCounts, goal: number, now: number = Date.now()): StreakInfo {
  const met = (ms: number) => (counts[dayKey(ms)] ?? 0) >= goal;
  let current = 0;
  let cursor = now;
  if (!met(cursor)) cursor -= DAY; // today not done yet: count from yesterday
  while (met(cursor)) {
    current++;
    cursor -= DAY;
  }
  const days = Object.keys(counts).filter((d) => counts[d] >= goal).sort();
  let best = 0;
  let run = 0;
  let prev: number | null = null;
  for (const d of days) {
    const t = Date.parse(d + "T00:00:00Z");
    run = prev !== null && t - prev === DAY ? run + 1 : 1;
    if (run > best) best = run;
    prev = t;
  }
  return { current, best: Math.max(best, current) };
}

/** Counts of the last `n` days, oldest first. */
export function lastDays(counts: DailyCounts, n: number, now: number = Date.now()): { day: string; count: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const day = dayKey(now - (n - 1 - i) * DAY);
    return { day, count: counts[day] ?? 0 };
  });
}
