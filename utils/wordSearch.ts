// Word-level search helpers built on the normalised text: suggestions while typing, search by
// (approximate) root, and typo-tolerant search. The word index is built once, on first use.
import { SURAHS } from "@/constants/quranData";
import { normalizeQuery, normalizeText, type VerseHit } from "@/utils/arabicSearch";

interface WordIndex {
  verses: VerseHit[];
  /** folded word → indexes into `verses` */
  postings: Map<string, number[]>;
  words: string[];
}

let cache: WordIndex | null = null;

function index(): WordIndex {
  if (cache) return cache;
  const verses: VerseHit[] = [];
  const postings = new Map<string, number[]>();
  for (const s of SURAHS) {
    for (const v of s.verses) {
      const vi = verses.length;
      verses.push({ surahNumber: s.number, verseNumber: v.number });
      const seen = new Set<string>();
      for (const w of normalizeText(v.text)[0].split(" ")) {
        if (!w || seen.has(w)) continue;
        seen.add(w);
        const list = postings.get(w);
        if (list) list.push(vi);
        else postings.set(w, [vi]);
      }
    }
  }
  cache = { verses, postings, words: [...postings.keys()] };
  return cache;
}

/** Most frequent words that start with the last word being typed. */
export function suggestWords(query: string, limit = 6): string[] {
  const tokens = normalizeQuery(query).split(" ");
  const last = tokens[tokens.length - 1];
  if (!last || last.length < 2) return [];
  const { postings, words } = index();
  return words
    .filter((w) => w.startsWith(last) && w !== last)
    .sort((a, b) => postings.get(b)!.length - postings.get(a)!.length)
    .slice(0, limit)
    .map((w) => [...tokens.slice(0, -1), w].join(" "));
}

/** Does `word` look like it derives from the three/four-letter `root`? Prefixes, suffixes and infix letters are tolerated. */
export function matchesRoot(word: string, root: string): boolean {
  if (root.length < 3 || word.length < root.length || word.length > root.length + 5) return false;
  let pos = -1;
  const positions: number[] = [];
  for (const ch of root) {
    pos = word.indexOf(ch, pos + 1);
    if (pos < 0) return false;
    positions.push(pos);
  }
  if (positions[0] > 3) return false;
  for (let i = 1; i < positions.length; i++) if (positions[i] - positions[i - 1] > 3) return false;
  return word.length - 1 - positions[positions.length - 1] <= 3;
}

export function searchByRoot(rootQuery: string): VerseHit[] {
  const root = normalizeQuery(rootQuery).replace(/ /g, "");
  if (root.length < 3 || root.length > 4) return [];
  const { postings, words, verses } = index();
  const found = new Set<number>();
  for (const w of words) {
    if (matchesRoot(w, root)) for (const vi of postings.get(w)!) found.add(vi);
  }
  return [...found].sort((a, b) => a - b).map((i) => verses[i]);
}

/** Edit distance, stopping early once it exceeds `max`. */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur.push(v);
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** Typo-tolerant search: used when the exact search finds nothing. */
export function searchFuzzy(query: string): { hits: VerseHit[]; corrected: string } | null {
  const tokens = normalizeQuery(query).split(" ").filter(Boolean);
  if (tokens.length === 0 || tokens.some((t) => t.length < 3)) return null;
  const { postings, words, verses } = index();
  let result: Set<number> | undefined;
  const corrected: string[] = [];
  for (const t of tokens) {
    const max = t.length >= 7 ? 2 : 1;
    const near: { w: string; d: number }[] = [];
    for (const w of words) {
      const d = editDistance(t, w, max);
      if (d <= max) near.push({ w, d });
    }
    if (near.length === 0) return null;
    near.sort((x, y) => x.d - y.d || postings.get(y.w)!.length - postings.get(x.w)!.length);
    corrected.push(near[0].w);
    const set = new Set<number>();
    for (const { w } of near) for (const vi of postings.get(w)!) set.add(vi);
    const prev: Set<number> | undefined = result;
    result = prev ? new Set([...prev].filter((x) => set.has(x))) : set;
  }
  if (!result || result.size === 0) return null;
  return { hits: [...result].sort((a, b) => a - b).map((i) => verses[i]), corrected: corrected.join(" ") };
}
