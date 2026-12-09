// Small labels shown on a verse when it belongs to a Quran theme or to the
// selected great verses, so the reader can jump to that collection.
import { THEMES_INDEX } from "@/constants/themesIndex";
import { GREAT_VERSES, greatKey } from "@/constants/greatVerses";

export interface VerseTag {
  kind: "theme" | "great";
  label: string;
  /** Theme title, or the great-verse key. */
  target: string;
}

let byVerse: Map<string, VerseTag[]> | null = null;

function build(): Map<string, VerseTag[]> {
  const m = new Map<string, VerseTag[]>();
  const add = (s: number, a: number, b: number, tag: VerseTag) => {
    for (let v = a; v <= b; v++) {
      const k = `${s}:${v}`;
      const list = m.get(k) ?? [];
      if (!list.some((t) => t.kind === tag.kind && t.target === tag.target)) list.push(tag);
      m.set(k, list);
    }
  };
  for (const t of THEMES_INDEX) for (const [s, a, b] of t.refs) add(s, a, b, { kind: "theme", label: t.title, target: t.title });
  for (const g of GREAT_VERSES) add(g.surah, g.from, g.to, { kind: "great", label: g.title, target: greatKey(g) });
  return m;
}

export function verseTags(surah: number, verse: number): VerseTag[] {
  byVerse ??= build();
  return byVerse.get(`${surah}:${verse}`) ?? [];
}
