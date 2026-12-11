// Suggests what to recite after Al-Fatiha in the next prayer, only from what the
// reader has memorised (so prayer doubles as revision). When a reading the Sunnah
// reports for that prayer is fully memorised, it comes first.
import { SURAHS } from "@/constants/quranData";

export const PRAYER_VERSES_KEY = "al_hifz_prayer_verses_widget";

export type PvPrayer = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";

export interface Passage { surah: number; from: number; to: number }

export interface Suggestion {
  /** One passage per rak'a (two, or three for witr). */
  rakat: Passage[];
  /** Why this suggestion. */
  reason: string;
  /** Source when it is from the Sunnah. */
  source?: string;
}

export interface PvState { index: number; prayer?: PvPrayer }
export const DEFAULT_PV_STATE: PvState = { index: 0 };

/** Widget button: next suggestion. */
export const PV_NEXT = "PV_NEXT";

/** State after a widget button press (index starts again when the prayer changes). */
export function pvAfterClick(st: PvState, action: string | undefined, prayer: PvPrayer): PvState {
  const base = st.prayer === prayer ? st : { ...st, index: 0, prayer };
  if (action === PV_NEXT) return { ...base, index: base.index + 1 };
  return base;
}

const whole = (s: number): Passage => ({ surah: s, from: 1, to: SURAHS[s - 1].verses.length });

/** Sunnah readings tied to a prayer (and to Friday). */
function sunnahFor(prayer: PvPrayer, friday: boolean): Suggestion[] {
  const out: Suggestion[] = [];
  if (prayer === "fajr" && friday) out.push({ rakat: [whole(32), whole(76)], reason: "فجر الجمعة: السجدة والإنسان", source: "متفق عليه" });
  if (prayer === "dhuhr" && friday) {
    out.push({ rakat: [whole(87), whole(88)], reason: "صلاة الجمعة: الأعلى والغاشية", source: "رواه مسلم" });
    out.push({ rakat: [whole(62), whole(63)], reason: "صلاة الجمعة: الجمعة والمنافقون", source: "رواه مسلم" });
  }
  if (prayer === "fajr") out.push({ rakat: [whole(109), whole(112)], reason: "سنة الفجر: الكافرون والإخلاص", source: "رواه مسلم" });
  if (prayer === "fajr") out.push({ rakat: [{ surah: 50, from: 1, to: 22 }, { surah: 50, from: 23, to: 45 }], reason: "الفجر: سورة ق", source: "رواه مسلم" });
  if (prayer === "maghrib") out.push({ rakat: [whole(109), whole(112)], reason: "سنة المغرب: الكافرون والإخلاص", source: "رواه الترمذي" });
  if (prayer === "isha") out.push({ rakat: [whole(87), whole(109), whole(112)], reason: "الوتر: الأعلى، الكافرون، الإخلاص", source: "رواه أبو داود والنسائي" });
  return out;
}

const isMemorised = (mastery: Record<string, number>, p: Passage) => {
  for (let v = p.from; v <= p.to; v++) if ((mastery[`${p.surah}:${v}`] ?? 0) < 2) return false;
  return true;
};

/** Runs of memorised verses (level ≥ 2) within a surah, cut to at most `max` verses. */
export function memorisedPassages(mastery: Record<string, number>, max = 10): Passage[] {
  const bySurah = new Map<number, number[]>();
  for (const [k, lvl] of Object.entries(mastery)) {
    if ((lvl ?? 0) < 2) continue;
    const [s, v] = k.split(":").map(Number);
    if (!SURAHS[s - 1] || !(v >= 1)) continue;
    bySurah.set(s, [...(bySurah.get(s) ?? []), v]);
  }
  const out: Passage[] = [];
  for (const [s, vs] of [...bySurah.entries()].sort((a, b) => a[0] - b[0])) {
    vs.sort((a, b) => a - b);
    let start = vs[0], prev = vs[0];
    const flush = () => {
      for (let a = start; a <= prev; a += max) out.push({ surah: s, from: a, to: Math.min(prev, a + max - 1) });
    };
    for (const v of vs.slice(1)) {
      if (v === prev + 1) { prev = v; continue; }
      flush();
      start = prev = v;
    }
    flush();
  }
  return out;
}

function hifzSuggestions(mastery: Record<string, number>): Suggestion[] {
  const ps = memorisedPassages(mastery);
  const out: Suggestion[] = [];
  for (let i = 0; i < ps.length; i += 2) {
    const b = ps[i + 1] ?? ps[0];
    // Recite in Mushaf order: the second rak'a should not come before the first.
    const pair = ps.length === 1 ? [ps[0], ps[0]] : [ps[i], b].sort((x, y) => x.surah - y.surah || x.from - y.from);
    out.push({ rakat: pair, reason: "من محفوظك: راجع حفظك في صلاتك" });
  }
  return out;
}

/** All suggestions for a prayer, in the order the widget cycles through them: memorised verses only. */
export function suggestionsFor(prayer: PvPrayer, friday: boolean, mastery: Record<string, number>): Suggestion[] {
  const sunnah = sunnahFor(prayer, friday).filter((sg) => sg.rakat.every((p) => isMemorised(mastery, p)));
  return [...sunnah, ...hifzSuggestions(mastery)];
}

export function pickSuggestion(list: Suggestion[], index: number): Suggestion {
  return list[((index % list.length) + list.length) % list.length];
}

export function passageLabel(p: Passage): string {
  const name = SURAHS[p.surah - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");
  const n = SURAHS[p.surah - 1].verses.length;
  if (p.from === 1 && p.to === n) return name;
  return p.from === p.to ? `${name} ${p.from}` : `${name} ${p.from}–${p.to}`;
}

/** The first verses of a passage as one string, for the larger widget sizes. */
export function passageText(p: Passage): string {
  return SURAHS[p.surah - 1].verses.slice(p.from - 1, p.to).map((v) => `${v.text.trim()} ﴿${v.number}﴾`).join(" ");
}
