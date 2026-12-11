// Suggests what to recite after Al-Fatiha in the next prayer: what the Sunnah
// reports for that prayer when there is something specific, otherwise passages
// of the length usually recommended for it, or passages the reader has
// memorised (so prayer doubles as revision).
import { SURAHS } from "@/constants/quranData";

export const PRAYER_VERSES_KEY = "al_hifz_prayer_verses_widget";

export type PvPrayer = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";
export type PvMode = "auto" | "hifz";

export interface Passage { surah: number; from: number; to: number }

export interface Suggestion {
  /** One passage per rak'a (two, or three for witr). */
  rakat: Passage[];
  /** Why this suggestion, shown under the title. */
  reason: string;
  /** Source when it is from the Sunnah. */
  source?: string;
}

export interface PvState { index: number; mode: PvMode; prayer?: PvPrayer }
export const DEFAULT_PV_STATE: PvState = { index: 0, mode: "auto" };

/** Widget buttons. */
export const PV_NEXT = "PV_NEXT";
export const PV_MODE = "PV_MODE";

/** State after a widget button press (index starts again when the prayer changes). */
export function pvAfterClick(st: PvState, action: string | undefined, prayer: PvPrayer): PvState {
  const base = st.prayer === prayer ? st : { ...st, index: 0, prayer };
  if (action === PV_NEXT) return { ...base, index: base.index + 1 };
  if (action === PV_MODE) return { ...base, index: 0, mode: base.mode === "auto" ? "hifz" : "auto" };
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

/** Surahs of the usual length for each prayer: long, middle and short mufassal. */
const POOLS: Record<PvPrayer, number[]> = {
  fajr: [51, 52, 53, 54, 55, 56, 57, 67, 71, 73, 76, 78],
  dhuhr: [78, 79, 80, 81, 82, 84, 85, 86, 87, 88, 89, 90, 91, 92],
  asr: [85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96],
  maghrib: [93, 94, 95, 97, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114],
  isha: [84, 85, 86, 87, 88, 90, 91, 92, 93, 95, 96, 97, 98],
};

/** Splits a long surah into rak'a-sized portions of at most `max` verses. */
function chunks(surah: number, max: number): Passage[] {
  const n = SURAHS[surah - 1].verses.length;
  const parts = Math.max(1, Math.ceil(n / max));
  const size = Math.ceil(n / parts);
  return Array.from({ length: parts }, (_, i) => ({ surah, from: i * size + 1, to: Math.min(n, (i + 1) * size) }));
}

function poolSuggestions(prayer: PvPrayer): Suggestion[] {
  const max = prayer === "fajr" ? 30 : prayer === "maghrib" ? 8 : 20;
  const units = POOLS[prayer].flatMap((s) => chunks(s, max));
  const out: Suggestion[] = [];
  for (let i = 0; i + 1 < units.length; i += 2) {
    out.push({ rakat: [units[i], units[i + 1]], reason: prayer === "fajr" ? "يُستحب في الفجر من طوال المفصّل" : prayer === "maghrib" ? "يُستحب في المغرب من قصار المفصّل" : "من أوساط المفصّل" });
  }
  return out;
}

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

/** All suggestions for a prayer, in the order the widget cycles through them. */
export function suggestionsFor(prayer: PvPrayer, friday: boolean, mode: PvMode, mastery: Record<string, number>): Suggestion[] {
  if (mode === "hifz") {
    const h = hifzSuggestions(mastery);
    if (h.length) return h;
  }
  return [...sunnahFor(prayer, friday), ...poolSuggestions(prayer)];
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
