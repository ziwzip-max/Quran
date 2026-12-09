// Worship trackers: the five daily prayers, the tasbih counter and Ramadan
// (fasting and reading). Data is stored per local day "YYYY-MM-DD". Pure
// functions, testable under Node.
import { hijriDate, isWhiteDay, specialDayOf, HIJRI_MONTHS, type HijriDate } from "@/utils/hijri";

export const PRAYER_LOG_KEY = "al_hifz_prayer_log";
export const TASBIH_KEY = "al_hifz_tasbih";
export const RAMADAN_KEY = "al_hifz_ramadan";
export const ADHKAR_KEY = "al_hifz_adhkar_progress";

const DAY = 24 * 3600 * 1000;

export const PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;
export type LoggedPrayer = (typeof PRAYERS)[number];
export const PRAYER_NAMES: Record<LoggedPrayer, string> = {
  fajr: "الفجر", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء",
};

/** "on time" / "late" (qada) for each prayer done that day. */
export type PrayerMark = "on_time" | "late";
export type PrayerLog = Record<string, Partial<Record<LoggedPrayer, PrayerMark>>>;

export function localDay(ms: number = Date.now()): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function shiftDay(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n, 12)).toISOString().slice(0, 10);
}

/** Cycles a prayer: not done → on time → late → not done. */
export function togglePrayer(log: PrayerLog, day: string, p: LoggedPrayer): PrayerLog {
  const today = { ...(log[day] ?? {}) };
  const cur = today[p];
  if (!cur) today[p] = "on_time";
  else if (cur === "on_time") today[p] = "late";
  else delete today[p];
  return { ...log, [day]: today };
}

export interface PrayerStats {
  days: number;
  done: number;
  onTime: number;
  /** Consecutive days (ending today, or yesterday if today is incomplete) with all five prayers. */
  streak: number;
  perPrayer: Record<LoggedPrayer, number>;
}

export function prayerStats(log: PrayerLog, days: number, today: string = localDay()): PrayerStats {
  const perPrayer = { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 } as Record<LoggedPrayer, number>;
  let done = 0;
  let onTime = 0;
  for (let i = 0; i < days; i++) {
    const day = log[shiftDay(today, -i)] ?? {};
    for (const p of PRAYERS) {
      if (day[p]) { done++; perPrayer[p]++; }
      if (day[p] === "on_time") onTime++;
    }
  }
  const full = (d: string) => PRAYERS.every((p) => log[d]?.[p]);
  let start = full(today) ? today : shiftDay(today, -1);
  let streak = 0;
  while (full(start) && streak < 10000) { streak++; start = shiftDay(start, -1); }
  return { days, done, onTime, streak, perPrayer };
}

// ── Tasbih ────────────────────────────────────────────────────────────────

export interface TasbihState {
  phrase: string;
  count: number;
  target: number;
  /** Total per local day, all phrases together. */
  daily: Record<string, number>;
}

export const TASBIH_PHRASES = [
  "سُبْحَانَ اللَّهِ",
  "الْحَمْدُ لِلَّهِ",
  "اللَّهُ أَكْبَرُ",
  "لَا إِلَهَ إِلَّا اللَّهُ",
  "أَسْتَغْفِرُ اللَّهَ",
  "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ",
  "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ",
  "اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ",
];
export const TASBIH_TARGETS = [33, 99, 100, 1000];

export const DEFAULT_TASBIH: TasbihState = { phrase: TASBIH_PHRASES[0], count: 0, target: 33, daily: {} };

/** One more count. `reachedTarget` is true exactly when the count lands on the target. */
export function tasbihTap(s: TasbihState, day: string = localDay()): { state: TasbihState; reachedTarget: boolean } {
  const count = s.count + 1;
  return {
    state: { ...s, count, daily: { ...s.daily, [day]: (s.daily[day] ?? 0) + 1 } },
    reachedTarget: s.target > 0 && count % s.target === 0,
  };
}

// ── Hijri month calendar ─────────────────────────────────────────────────

export interface CalendarDay {
  /** Gregorian local day "YYYY-MM-DD". */
  day: string;
  hijri: HijriDate;
  occasion: string | null;
  /** Why fasting is recommended that day, if it is. */
  fast: string | null;
  weekday: number;
}

/** Recommended (sunnah) fasting reason for a day, or null. Ramadan is obligatory, Eid days are forbidden. */
export function fastingReason(h: HijriDate, weekday: number): string | null {
  if (h.month === 9) return "صيام رمضان";
  if ((h.month === 10 && h.day === 1) || (h.month === 12 && h.day >= 10 && h.day <= 13)) return null;
  if (h.month === 12 && h.day === 9) return "صيام يوم عرفة";
  if (h.month === 1 && (h.day === 9 || h.day === 10)) return "صيام تاسوعاء وعاشوراء";
  if (isWhiteDay(h)) return "الأيام البيض";
  if (weekday === 1) return "صيام الاثنين";
  if (weekday === 4) return "صيام الخميس";
  return null;
}

/**
 * Every day of the Hijri month containing `at`, with occasions and fasting days.
 * Dates follow `hijriDate`, so the user's Hijri offset applies.
 */
export function hijriMonth(at: Date, offset = 0): { title: string; days: CalendarDay[] } {
  const h0 = hijriDate(at, offset);
  // Walk back to the 1st, then forward while still in the same month.
  let t = at.getTime() - (h0.day - 1) * DAY;
  for (let guard = 0; guard < 3 && hijriDate(new Date(t), offset).day !== 1; guard++) {
    t += hijriDate(new Date(t), offset).day > 15 ? DAY : -DAY;
  }
  const days: CalendarDay[] = [];
  for (let i = 0; i < 31; i++) {
    const d = new Date(t + i * DAY);
    const h = hijriDate(d, offset);
    if (h.month !== h0.month) break;
    const day = localDay(d.getTime());
    const [y, m, dd] = day.split("-").map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, dd)).getUTCDay();
    days.push({ day, hijri: h, occasion: specialDayOf(h), fast: fastingReason(h, weekday), weekday });
  }
  return { title: `${HIJRI_MONTHS[h0.month - 1]} ${h0.year}`, days };
}

// ── Ramadan ───────────────────────────────────────────────────────────────

export interface RamadanDay {
  fasted?: boolean;
  /** Juz (or pages / 20) read that day. */
  juz?: number;
  taraweeh?: boolean;
}
/** Keyed by Hijri year, then Ramadan day (1–30). */
export type RamadanLog = Record<string, Record<string, RamadanDay>>;

export function ramadanTotals(log: RamadanLog, year: number): { fasted: number; juz: number; taraweeh: number } {
  const y = log[String(year)] ?? {};
  let fasted = 0;
  let juz = 0;
  let taraweeh = 0;
  for (const d of Object.values(y)) {
    if (d.fasted) fasted++;
    if (d.taraweeh) taraweeh++;
    juz += d.juz ?? 0;
  }
  return { fasted, juz, taraweeh };
}

/** The next recommended fasting day within a week, as a short label ("غدًا: صيام الخميس"), or null. */
export function nextFastingDay(now: Date = new Date(), offset = 0): string | null {
  for (let i = 0; i < 8; i++) {
    const d = new Date(now.getTime() + i * DAY);
    const reason = fastingReason(hijriDate(d, offset), d.getDay());
    if (reason) return i === 0 ? `اليوم: ${reason}` : i === 1 ? `غدًا: ${reason}` : reason;
  }
  return null;
}

/** Prayers logged on each of the last `days` days, oldest first (0–5 each). */
export function prayerHistory(log: PrayerLog, days: number, today: string = localDay()): number[] {
  return Array.from({ length: days }, (_, i) => {
    const d = log[shiftDay(today, i - days + 1)] ?? {};
    return PRAYERS.filter((p) => d[p]).length;
  });
}

export interface MonthCell {
  day: string;
  date: number;
  done: number;
  onTime: number;
}

/** One Gregorian month of the prayer log, with leading blanks so the grid starts on Saturday. */
export function prayerMonth(log: PrayerLog, year: number, month: number): { blanks: number; cells: MonthCell[]; done: number; onTime: number; fullDays: number } {
  const n = new Date(year, month + 1, 0).getDate();
  const p = (x: number) => String(x).padStart(2, "0");
  const cells: MonthCell[] = [];
  let done = 0, onTime = 0, fullDays = 0;
  for (let d = 1; d <= n; d++) {
    const day = `${year}-${p(month + 1)}-${p(d)}`;
    const e = log[day] ?? {};
    const c = PRAYERS.filter((k) => e[k]).length;
    const t = PRAYERS.filter((k) => e[k] === "on_time").length;
    done += c; onTime += t; if (c === 5) fullDays++;
    cells.push({ day, date: d, done: c, onTime: t });
  }
  const blanks = (new Date(year, month, 1).getDay() + 1) % 7; // Saturday first
  return { blanks, cells, done, onTime, fullDays };
}
