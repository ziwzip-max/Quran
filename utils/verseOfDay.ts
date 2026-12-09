import { VOD_LIST } from "@/constants/verseOfDayList";
import { SELECTED_PASSAGES } from "@/constants/selectedPassages";

type Vod = { surahNumber: number; verseNumber: number };

/** The curated list, then the first verse of each selected passage not already in it. */
export const VERSE_POOL: Vod[] = (() => {
  const seen = new Set(VOD_LIST.map((v) => `${v.surahNumber}:${v.verseNumber}`));
  const extra: Vod[] = [];
  for (const [s, a] of SELECTED_PASSAGES) {
    const k = `${s}:${a}`;
    if (seen.has(k)) continue;
    seen.add(k);
    extra.push({ surahNumber: s, verseNumber: a });
  }
  return [...VOD_LIST, ...extra];
})();

export function getVerseOfDay(now: number = Date.now()): Vod {
  const dayEpoch = Math.floor(now / 86400000);
  return VERSE_POOL[dayEpoch % VERSE_POOL.length];
}
