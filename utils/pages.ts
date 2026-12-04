import { PAGE_STARTS } from "@/constants/pageStarts";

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

import { HIZB_START } from "@/constants/quranMeta";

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
