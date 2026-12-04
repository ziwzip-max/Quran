// Listening quiz: a verse is played, the reader picks which verse it was among four.
import { SURAHS } from "@/constants/quranData";
import { normalizeText } from "@/utils/arabicSearch";

export interface QuizVerse {
  surahNumber: number;
  verseNumber: number;
  text: string;
}

export interface QuizQuestion {
  answer: QuizVerse;
  options: QuizVerse[];
}

const wordCount = (t: string) => t.split(/\s+/).filter(Boolean).length;

/** Short opening of a verse, as shown on an option. */
export function snippet(text: string, words = 7): string {
  const w = text.split(/\s+/).filter(Boolean);
  return w.length <= words ? text : w.slice(0, words).join(" ") + " …";
}

function shuffle<T>(arr: T[], rnd: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Builds `count` questions. Answers come from `pool` (e.g. memorised verses) when it has enough
 * verses, otherwise from the whole Quran. Wrong options have a similar length so that length does not give it away.
 */
export function buildQuiz(count: number, pool: { surahNumber: number; verseNumber: number }[] = [], rnd: () => number = Math.random): QuizQuestion[] {
  const all: QuizVerse[] = SURAHS.flatMap((s) => s.verses.map((v) => ({ surahNumber: s.number, verseNumber: v.number, text: v.text })));
  const usable = (v: QuizVerse) => wordCount(v.text) >= 4 && wordCount(v.text) <= 25;
  const poolSet = new Set(pool.map((p) => `${p.surahNumber}:${p.verseNumber}`));
  let answers = all.filter((v) => usable(v) && poolSet.has(`${v.surahNumber}:${v.verseNumber}`));
  if (answers.length < count) answers = all.filter(usable);
  const picked = shuffle(answers, rnd).slice(0, count);
  const distinctOpening = (a: QuizVerse, b: QuizVerse) => normalizeText(snippet(a.text))[0] !== normalizeText(snippet(b.text))[0];
  return picked.map((answer) => {
    const len = wordCount(answer.text);
    const near = all.filter((v) => v !== answer && Math.abs(wordCount(v.text) - len) <= 3 && distinctOpening(v, answer));
    const wrong = shuffle(near, rnd).slice(0, 3);
    return { answer, options: shuffle([answer, ...wrong], rnd) };
  });
}
