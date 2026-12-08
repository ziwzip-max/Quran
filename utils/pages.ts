import { PAGE_STARTS } from "@/constants/pageStarts";
import { HIZB_START } from "@/constants/quranMeta";

export const TOTAL_PAGES = PAGE_STARTS.length; // 604

/** 1-based mushaf page that contains a verse. */
export function pageOf(surah: number, verse: number): number {
  let lo = 0;
  let hi = TOTAL_PAGES - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    const [s, v] = PAGE_STARTS[mid];
    if (s < surah || (s === surah && v <= verse)) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}


/** Juz (1-30) that contains a verse. */
export function juzOf(surah: number, verse: number): number {
  let hizb = 1;
  for (let i = 0; i < HIZB_START.length; i++) {
    const h = HIZB_START[i];
    if (h.surah < surah || (h.surah === surah && h.verse <= verse)) hizb = i + 1;
    else break;
  }
  return Math.ceil(hizb / 2);
}

/** Verses on a mushaf page, in order. `versesCount(s)` gives a surah's verse count. */
export function versesOfPage(page: number, versesCount: (surah: number) => number): { surah: number; verse: number }[] {
  const p = Math.max(1, Math.min(TOTAL_PAGES, page));
  const [s0, v0] = PAGE_STARTS[p - 1];
  const end = p < TOTAL_PAGES ? PAGE_STARTS[p] : null;
  const out: { surah: number; verse: number }[] = [];
  let s = s0;
  let v = v0;
  while (s <= 114) {
    if (end && s === end[0] && v === end[1]) break;
    out.push({ surah: s, verse: v });
    v++;
    if (v > versesCount(s)) { s++; v = 1; }
  }
  return out;
}
