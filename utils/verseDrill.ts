// Per-verse review (finer than the block review): each verse keeps its own last
// review time; the weakest and longest-unreviewed verses come first.
import { isDueForReview } from "@/utils/srs";

export const VERSE_REVIEWS_KEY = "al_hifz_verse_reviews";

export interface DrillVerse {
  surah: number;
  verse: number;
}

export const vkey = (v: DrillVerse) => `${v.surah}:${v.verse}`;

/**
 * Memorised verses (level ≥ 1), weakest first: lower mastery level, then
 * verses never drilled, then the oldest drill. Due verses (by the same rules as
 * blocks) come before verses that are not due yet.
 */
export function weakestFirst(
  mastery: Record<string, number>,
  verseReviews: Record<string, number>,
  now: number = Date.now(),
): DrillVerse[] {
  const items = Object.entries(mastery)
    .filter(([, lvl]) => lvl >= 1)
    .map(([k, lvl]) => {
      const [surah, verse] = k.split(":").map(Number);
      const due = isDueForReview(k, verseReviews, lvl, now);
      return { surah, verse, lvl, due, last: verseReviews[k] ?? -1 };
    });
  items.sort((a, b) => Number(b.due) - Number(a.due) || a.lvl - b.lvl || a.last - b.last || a.surah - b.surah || a.verse - b.verse);
  return items.map(({ surah, verse }) => ({ surah, verse }));
}

/** How many of the leading words of a verse are shown as the prompt. */
export function promptLength(wordCount: number): number {
  if (wordCount <= 3) return 1;
  if (wordCount <= 8) return 2;
  return 3;
}

/** How many memorised verses are due for review now. */
export function dueVerseCount(mastery: Record<string, number>, verseReviews: Record<string, number>, now: number = Date.now()): number {
  return Object.entries(mastery).filter(([k, lvl]) => lvl >= 1 && isDueForReview(k, verseReviews, lvl, now)).length;
}
