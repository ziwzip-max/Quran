// "Year in review": totals for one calendar year from what the app already stores.
import type { PrayerLog } from "@/utils/worship";

export interface YearInput {
  year: number;
  dailyCounts: Record<string, number>;
  prayerLog: PrayerLog;
  tasbihDaily: Record<string, number>;
  mastery: Record<string, number>;
  sessions: { day: string; errors: number }[];
  greatRead: number;
  khatmaPages: number;
  journeySteps: number;
}

export interface YearReview {
  reviews: number;
  activeDays: number;
  bestStreak: number;
  bestMonth: number | null;
  prayers: number;
  prayersOnTime: number;
  tasbih: number;
  memorised: number;
  learning: number;
  sessions: number;
  flawlessSessions: number;
  greatRead: number;
  khatmaPages: number;
  journeySteps: number;
}

const inYear = (day: string, y: number) => day.startsWith(`${y}-`);

function bestRun(days: string[]): number {
  const sorted = [...new Set(days)].sort();
  let best = 0, run = 0, prev = 0;
  for (const d of sorted) {
    const t = Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
    run = prev && t - prev === 86400000 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  return best;
}

export function yearReview(i: YearInput): YearReview {
  const y = i.year;
  const reviewDays = Object.entries(i.dailyCounts).filter(([d, n]) => inYear(d, y) && n > 0);
  const months = new Array(12).fill(0);
  for (const [d, n] of reviewDays) months[+d.slice(5, 7) - 1] += n;
  const top = Math.max(...months);
  let prayers = 0, onTime = 0;
  for (const [d, e] of Object.entries(i.prayerLog)) {
    if (!inYear(d, y)) continue;
    for (const v of Object.values(e)) { if (v) prayers++; if (v === "on_time") onTime++; }
  }
  const levels = Object.values(i.mastery);
  const sessions = i.sessions.filter((s) => inYear(s.day, y));
  const activity = [...reviewDays.map(([d]) => d), ...Object.keys(i.prayerLog).filter((d) => inYear(d, y)), ...sessions.map((s) => s.day)];
  return {
    reviews: reviewDays.reduce((a, [, n]) => a + n, 0),
    activeDays: new Set(activity).size,
    bestStreak: bestRun(reviewDays.map(([d]) => d)),
    bestMonth: top > 0 ? months.indexOf(top) : null,
    prayers,
    prayersOnTime: onTime,
    tasbih: Object.entries(i.tasbihDaily).filter(([d]) => inYear(d, y)).reduce((a, [, n]) => a + n, 0),
    memorised: levels.filter((l) => l >= 3).length,
    learning: levels.filter((l) => l > 0 && l < 3).length,
    sessions: sessions.length,
    flawlessSessions: sessions.filter((s) => s.errors === 0).length,
    greatRead: i.greatRead,
    khatmaPages: i.khatmaPages,
    journeySteps: i.journeySteps,
  };
}
