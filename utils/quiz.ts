// Memorisation games: previous/next verse, "which surah?", and putting shuffled
// words back in order. Pure functions with an injectable random source, so they
// can be unit-tested under Node.
import { SURAHS } from "@/constants/quranData";
import { verseWords } from "@/utils/mutashabihat";

export interface Ref {
  surah: number;
  verse: number;
}

export type Rng = () => number;

const JUZ_AMMA = Array.from({ length: 37 }, (_, i) => 78 + i);

/** Verses the learner knows (mastery ≥ 1); Juz ʿAmma when nothing is marked yet. */
export function quizPool(mastery: Record<string, number>): Ref[] {
  const out: Ref[] = [];
  for (const [k, lvl] of Object.entries(mastery)) {
    if (lvl < 1) continue;
    const [surah, verse] = k.split(":").map(Number);
    if (SURAHS[surah - 1]?.verses[verse - 1]) out.push({ surah, verse });
  }
  if (out.length >= 4) return out.sort((a, b) => a.surah - b.surah || a.verse - b.verse);
  return JUZ_AMMA.flatMap((s) => SURAHS[s - 1].verses.map((v) => ({ surah: s, verse: v.number })));
}

export const pick = <T,>(list: readonly T[], rng: Rng): T => list[Math.floor(rng() * list.length) % list.length];

export function shuffle<T>(list: readonly T[], rng: Rng): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const verseText = (r: Ref) => SURAHS[r.surah - 1].verses[r.verse - 1].text.trim();

/** A previous/next question: the shown verse and the verse to recite. Null when the pool has no neighbour. */
export function neighbourQuestion(pool: Ref[], rng: Rng): { shown: Ref; answer: Ref; direction: "before" | "after" } | null {
  for (let tries = 0; tries < 30; tries++) {
    const shown = pick(pool, rng);
    const n = SURAHS[shown.surah - 1].versesCount;
    const dirs: ("before" | "after")[] = [];
    if (shown.verse > 1) dirs.push("before");
    if (shown.verse < n) dirs.push("after");
    if (!dirs.length) continue;
    const direction = pick(dirs, rng);
    return { shown, answer: { surah: shown.surah, verse: shown.verse + (direction === "after" ? 1 : -1) }, direction };
  }
  return null;
}

/** "Which surah?": a verse and four surah choices (the right one included), in random order. */
export function surahQuestion(pool: Ref[], rng: Rng): { verse: Ref; choices: number[] } {
  const verse = pick(pool, rng);
  const known = [...new Set(pool.map((r) => r.surah))].filter((s) => s !== verse.surah);
  const near = [verse.surah - 2, verse.surah - 1, verse.surah + 1, verse.surah + 2].filter((s) => s >= 1 && s <= 114);
  const others = shuffle([...new Set([...known, ...near])].filter((s) => s !== verse.surah), rng);
  while (others.length < 3) {
    const s = 1 + Math.floor(rng() * 114);
    if (s !== verse.surah && !others.includes(s)) others.push(s);
  }
  return { verse, choices: shuffle([verse.surah, ...others.slice(0, 3)], rng) };
}

/** Words of a verse to put back in order: at most `max` words (a verse start for long verses), shuffled differently from the original. */
export function orderPuzzle(ref: Ref, rng: Rng, max = 10): { words: string[]; shuffled: number[] } {
  const words = verseText(ref).split(/\s+/u).filter((w) => verseWords(w).length > 0).slice(0, max);
  const idx = words.map((_, i) => i);
  let shuffled = shuffle(idx, rng);
  for (let t = 0; t < 5 && words.length > 1 && shuffled.every((v, i) => v === i); t++) shuffled = shuffle(idx, rng);
  return { words, shuffled };
}

/** Whether the words picked so far are a correct start (same words, ignoring vowels and repeated words' positions). */
export function orderOk(words: string[], picked: number[]): boolean {
  return picked.every((wi, i) => verseWords(words[wi]).join() === verseWords(words[i]).join());
}
