// Mastery per mushaf page, for the memorisation map. Pure, testable under Node.
import { TOTAL_PAGES, versesOfPage } from "@/utils/pages";

export interface PageLevel {
  total: number;
  learnt: number;
  /** Average mastery (0–3) of the page's verses. */
  avg: number;
}

export function pageLevels(mastery: Record<string, number>, versesCount: (surah: number) => number): PageLevel[] {
  const out: PageLevel[] = [];
  for (let p = 1; p <= TOTAL_PAGES; p++) {
    const vs = versesOfPage(p, versesCount);
    let sum = 0;
    let learnt = 0;
    for (const v of vs) {
      const l = mastery[`${v.surah}:${v.verse}`] ?? 0;
      sum += l;
      if (l >= 1) learnt++;
    }
    out.push({ total: vs.length, learnt, avg: vs.length ? sum / vs.length : 0 });
  }
  return out;
}
