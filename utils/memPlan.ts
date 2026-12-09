// Memorisation plan: a range of surahs learnt in N weeks, split into daily
// portions of whole verses. Pure functions, testable under Node.
import { SURAHS } from "@/constants/quranData";

export const MEM_PLAN_KEY = "al_hifz_mem_plan";
const DAY = 24 * 3600 * 1000;

export interface MemPlan {
  /** First and last surah (inclusive, in reading order). */
  fromSurah: number;
  toSurah: number;
  /** Optional first verse in `fromSurah` and last verse in `toSurah` (whole surahs when absent). */
  fromVerse?: number;
  toVerse?: number;
  weeks: number;
  /** Days of the week that are rest days (0 = Sunday). */
  restDays: number[];
  /** Local start day, "YYYY-MM-DD". */
  start: string;
}

export interface VerseRef {
  surah: number;
  verse: number;
}

export interface Portion {
  from: VerseRef;
  to: VerseRef;
  count: number;
}

function parseDay(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, d, 12);
}

export function localDay(ms: number = Date.now()): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** All verses of the plan, in order. */
export function planVerses(plan: Pick<MemPlan, "fromSurah" | "toSurah" | "fromVerse" | "toVerse">): VerseRef[] {
  const lo = Math.max(1, Math.min(plan.fromSurah, plan.toSurah));
  const hi = Math.min(114, Math.max(plan.fromSurah, plan.toSurah));
  const out: VerseRef[] = [];
  for (let s = lo; s <= hi; s++) {
    const n = SURAHS[s - 1].versesCount;
    const first = s === lo && plan.fromVerse ? Math.min(Math.max(1, plan.fromVerse), n) : 1;
    const last = s === hi && plan.toVerse ? Math.min(Math.max(first, plan.toVerse), n) : n;
    for (let v = first; v <= last; v++) out.push({ surah: s, verse: v });
  }
  return out;
}

/** Short label of a plan's range: "البقرة 1–20" or "النبأ ← الناس". */
export function planLabel(plan: Pick<MemPlan, "fromSurah" | "toSurah" | "fromVerse" | "toVerse">): string {
  const name = (s: number) => SURAHS[s - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");
  const vs = planVerses(plan);
  if (!vs.length) return name(plan.fromSurah);
  const a = vs[0];
  const b = vs[vs.length - 1];
  const whole = a.verse === 1 && b.verse === SURAHS[b.surah - 1].versesCount;
  if (a.surah === b.surah) return whole ? name(a.surah) : `${name(a.surah)} ${a.verse}–${b.verse}`;
  return whole ? `${name(a.surah)} ← ${name(b.surah)}` : `${name(a.surah)} ${a.verse} ← ${name(b.surah)} ${b.verse}`;
}

/** Study days of the plan (rest days excluded), as "YYYY-MM-DD". */
export function studyDays(plan: MemPlan): string[] {
  const start = parseDay(plan.start);
  const out: string[] = [];
  for (let i = 0; i < plan.weeks * 7; i++) {
    const t = start + i * DAY;
    if (plan.restDays.includes(new Date(t).getUTCDay())) continue;
    out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}

/** Portion for every study day: verses spread evenly, never splitting a verse. */
export function planPortions(plan: MemPlan): { day: string; portion: Portion | null }[] {
  const verses = planVerses(plan);
  const days = studyDays(plan);
  if (days.length === 0) return [];
  return days.map((day, i) => {
    const a = Math.floor((i * verses.length) / days.length);
    const b = Math.floor(((i + 1) * verses.length) / days.length);
    if (b <= a) return { day, portion: null };
    return { day, portion: { from: verses[a], to: verses[b - 1], count: b - a } };
  });
}

export interface PlanStatus {
  totalVerses: number;
  totalDays: number;
  /** Index of today among the study days, or -1 when today is a rest day / outside the plan. */
  todayIndex: number;
  today: Portion | null;
  /** Verses that should be learnt by the end of today. */
  expectedByToday: number;
  finished: boolean;
  endDay: string;
}

export function planStatus(plan: MemPlan, today: string = localDay()): PlanStatus {
  const portions = planPortions(plan);
  const totalVerses = planVerses(plan).length;
  const todayIndex = portions.findIndex((p) => p.day === today);
  let expected = 0;
  for (const p of portions) if (p.day <= today && p.portion) expected += p.portion.count;
  const endDay = portions.length ? portions[portions.length - 1].day : plan.start;
  return {
    totalVerses,
    totalDays: portions.length,
    todayIndex,
    today: todayIndex >= 0 ? portions[todayIndex].portion : null,
    expectedByToday: expected,
    finished: today > endDay,
    endDay,
  };
}

/** Verses of the plan already learnt (mastery ≥ 1). */
export function learntCount(plan: MemPlan, mastery: Record<string, number>): number {
  return planVerses(plan).filter((v) => (mastery[`${v.surah}:${v.verse}`] ?? 0) >= 1).length;
}

export function formatPortion(p: Portion): string {
  const name = (s: number) => SURAHS[s - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");
  if (p.from.surah === p.to.surah) {
    return p.from.verse === p.to.verse
      ? `${name(p.from.surah)} ${p.from.verse}`
      : `${name(p.from.surah)} ${p.from.verse}–${p.to.verse}`;
  }
  return `${name(p.from.surah)} ${p.from.verse} ← ${name(p.to.surah)} ${p.to.verse}`;
}
