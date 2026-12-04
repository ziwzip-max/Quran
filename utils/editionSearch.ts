// Search inside the translations and the tafsir. Their texts are saved on the device per surah
// (see quranTexts.ts); "download" fetches a whole edition in one request so search and reading
// work offline.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { EDITIONS, type TranslationLang } from "@/utils/quranTexts";
import { normalizeQuery } from "@/utils/arabicSearch";
import type { VerseHit } from "@/utils/arabicSearch";

export type EditionKind = "tafsir" | "fr" | "en";
export const CACHE_PREFIX = "al_hifz_ed_";

export function editionId(kind: EditionKind): string {
  return EDITIONS[kind];
}

export function kindForLang(lang: TranslationLang): EditionKind {
  return lang === "en" ? "en" : "fr";
}

const keyOf = (edition: string, surah: number) => `${CACHE_PREFIX}${edition}_${surah}`;

export async function isEditionDownloaded(kind: EditionKind): Promise<boolean> {
  const ed = editionId(kind);
  const keys = await AsyncStorage.getAllKeys();
  const have = new Set(keys);
  for (let n = 1; n <= 114; n++) if (!have.has(keyOf(ed, n))) return false;
  return true;
}

/** Downloads the whole edition (one request) and stores it surah by surah. */
export async function downloadEdition(kind: EditionKind): Promise<void> {
  const ed = editionId(kind);
  const res = await fetch(`https://api.alquran.cloud/v1/quran/${ed}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  const surahs: { number: number; ayahs: { text: string }[] }[] = json?.data?.surahs ?? [];
  if (surahs.length !== 114) throw new Error("incomplete");
  await AsyncStorage.multiSet(surahs.map((s) => [keyOf(ed, s.number), JSON.stringify(s.ayahs.map((a) => a.text))]));
}

function fold(kind: EditionKind, text: string): string {
  if (kind === "tafsir") return normalizeQuery(text);
  return text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

const loaded = new Map<string, string[][]>();

async function loadAll(kind: EditionKind): Promise<string[][] | null> {
  const ed = editionId(kind);
  const mem = loaded.get(ed);
  if (mem) return mem;
  const keys = Array.from({ length: 114 }, (_, i) => keyOf(ed, i + 1));
  const rows = await AsyncStorage.multiGet(keys);
  const all: string[][] = [];
  for (const [, v] of rows) {
    if (!v) return null;
    try {
      all.push(JSON.parse(v));
    } catch {
      return null;
    }
  }
  loaded.set(ed, all);
  return all;
}

export interface EditionHit extends VerseHit {
  text: string;
}

/** Verses whose translation/tafsir contains the query; null when the edition is not fully on the device. */
export async function searchEdition(kind: EditionKind, query: string, limit = 300): Promise<EditionHit[] | null> {
  const q = fold(kind, query).trim();
  if (q.length < 3) return [];
  const all = await loadAll(kind);
  if (!all) return null;
  const hits: EditionHit[] = [];
  for (let s = 0; s < all.length && hits.length < limit; s++) {
    for (let v = 0; v < all[s].length && hits.length < limit; v++) {
      if (fold(kind, all[s][v]).includes(q)) hits.push({ surahNumber: s + 1, verseNumber: v + 1, text: all[s][v] });
    }
  }
  return hits;
}
