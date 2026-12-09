// Finds verses from a speech-to-text transcript of a recitation. Speech
// recognisers drop diacritics and mishear some words, so verses are ranked by
// how many of the transcript's word pairs (and long words) they contain.
import { SURAHS } from "@/constants/quranData";
import { normalizeQuery, normalizeText } from "@/utils/arabicSearch";

interface Entry { surah: number; verse: number; words: string[]; pairs: Set<string>; set: Set<string> }
let index: Entry[] | null = null;

/** Folds spellings the recogniser and the Uthmani text write differently. */
const fold = (w: string) => w.replace(/^(و|ف)(?=ال)/u, "").replace(/ى/g, "ي").replace(/ة/g, "ه");

function words(s: string): string[] {
  return s.split(/\s+/).map(fold).filter((w) => w.length > 1);
}

function build(): Entry[] {
  return SURAHS.flatMap((s) => s.verses.map((v) => {
    const [a, b] = normalizeText(v.text);
    const w = words(b);
    const all = new Set([...w, ...words(a)]);
    const pairs = new Set<string>();
    for (let i = 0; i + 1 < w.length; i++) pairs.add(`${w[i]} ${w[i + 1]}`);
    return { surah: s.number, verse: v.number, words: w, pairs, set: all };
  }));
}

export interface ReciteHit { surah: number; verse: number; score: number }

export function matchRecitation(transcript: string, limit = 5): ReciteHit[] {
  const q = words(normalizeQuery(transcript));
  if (q.length < 2) return [];
  index ??= build();
  const qPairs: string[] = [];
  for (let i = 0; i + 1 < q.length; i++) qPairs.push(`${q[i]} ${q[i + 1]}`);
  const long = q.filter((w) => w.length >= 3);
  const hits: ReciteHit[] = [];
  for (const e of index) {
    let score = 0;
    for (const p of qPairs) if (e.pairs.has(p)) score += 2;
    for (const w of long) if (e.set.has(w)) score += 1;
    if (score > 0) hits.push({ surah: e.surah, verse: e.verse, score: score / (qPairs.length * 2 + long.length) });
  }
  return hits.sort((a, b) => b.score - a.score || a.surah - b.surah || a.verse - b.verse).slice(0, limit);
}
