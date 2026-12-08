// Similar verses (متشابهات): verses that share most of their wording with
// another one, the classic trap when reciting from memory. Found by comparing
// word pairs of the normalised text; the index is built once, on first use.
import { SURAHS } from "@/constants/quranData";
import { normalizeQuery, normalizeText } from "@/utils/arabicSearch";

interface Entry {
  surah: number;
  verse: number;
  words: string[];
  pairs: Set<string>;
}

let entries: Entry[] | null = null;
let byPair: Map<string, number[]> | null = null;

export function verseWords(text: string): string[] {
  return normalizeText(text)[0].split(" ").filter(Boolean);
}

function build() {
  if (entries && byPair) return;
  entries = [];
  byPair = new Map();
  for (const s of SURAHS) {
    for (const v of s.verses) {
      const words = verseWords(v.text);
      const pairs = new Set<string>();
      for (let i = 0; i + 1 < words.length; i++) pairs.add(words[i] + " " + words[i + 1]);
      const idx = entries.length;
      entries.push({ surah: s.number, verse: v.number, words, pairs });
      for (const p of pairs) {
        const list = byPair.get(p);
        if (list) list.push(idx);
        else byPair.set(p, [idx]);
      }
    }
  }
}

export interface SimilarVerse {
  surah: number;
  verse: number;
  /** Share of word pairs in common, relative to the shorter verse (0–1). */
  score: number;
  /** Words of the other verse, with the ones absent from the target marked. */
  words: { text: string; differs: boolean }[];
}

/** Verses most similar to `surah:verse`, best first. Very common pairs (over 300 verses) are ignored. */
export function similarVerses(surah: number, verse: number, limit = 5, minScore = 0.5): SimilarVerse[] {
  build();
  const all = entries!;
  const target = all.find((e) => e.surah === surah && e.verse === verse);
  if (!target || target.pairs.size < 2) return [];
  const shared = new Map<number, number>();
  for (const p of target.pairs) {
    const list = byPair!.get(p)!;
    if (list.length > 300) continue;
    for (const i of list) shared.set(i, (shared.get(i) ?? 0) + 1);
  }
  const out: SimilarVerse[] = [];
  for (const [i, n] of shared) {
    const e = all[i];
    if (e === target || n < 2) continue;
    const score = n / Math.min(target.pairs.size, e.pairs.size);
    if (score < minScore) continue;
    const targetWords = new Set(target.words);
    const raw = SURAHS[e.surah - 1].verses[e.verse - 1].text.trim().split(/\s+/u);
    const words = raw.map((w) => {
      const norm = verseWords(w)[0];
      return { text: w, differs: norm !== undefined && !targetWords.has(norm) };
    });
    out.push({ surah: e.surah, verse: e.verse, score: Math.min(1, score), words });
  }
  return out.sort((a, b) => b.score - a.score || a.surah - b.surah || a.verse - b.verse).slice(0, limit);
}

/**
 * Checks a typed continuation against the expected words, ignoring vowels and
 * letter variants. Words are aligned (longest common subsequence), so one
 * missing or extra word does not shift the rest. Pause marks are skipped.
 */
export function checkContinuation(expected: string[], typed: string): { word: string; ok: boolean }[] {
  const exp = expected.filter((w) => verseWords(w).length > 0);
  const said = normalizeQuery(typed).split(" ").filter(Boolean);
  const forms = exp.map((w) => normalizeText(w));
  const eq = (i: number, j: number) => forms[i][0] === said[j] || forms[i][1] === said[j];
  const n = exp.length;
  const m = said.length;
  const dp = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = eq(i, j) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ok = new Array<boolean>(n).fill(false);
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (eq(i, j)) { ok[i] = true; i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return exp.map((word, i) => ({ word, ok: ok[i] }));
}
