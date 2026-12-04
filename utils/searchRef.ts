// Understands "go to" queries: 2:255, البقرة 255, سورة الكهف, صفحة 50, جزء 5, حزب 12.
import { SURAHS } from "@/constants/quranData";
import { TOTAL_PAGES } from "@/utils/pages";
import { normalizeQuery } from "@/utils/arabicSearch";

export type Ref =
  | { type: "verse"; surah: number; verse: number }
  | { type: "surah"; surah: number }
  | { type: "page"; page: number }
  | { type: "juz"; juz: number }
  | { type: "hizb"; hizb: number };

function latinDigits(s: string): string {
  return s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

const stripArticle = (s: string) => s.replace(/^ال/, "");

const SURAH_KEYS = SURAHS.map((s) => {
  const arabic = normalizeQuery(s.nameArabic).replace(/^سوره\s+/, "");
  const translit = s.nameTranslit.toLowerCase().replace(/[^a-z0-9]/g, "");
  return { number: s.number, arabic: stripArticle(arabic), translit, verses: s.verses.length };
});

function findSurah(name: string): (typeof SURAH_KEYS)[number] | null {
  const arabic = stripArticle(normalizeQuery(name).replace(/^سوره\s+/, "").trim());
  if (arabic.length >= 2 && /[؀-ۿ]/.test(arabic)) {
    return SURAH_KEYS.find((s) => s.arabic === arabic) ?? null;
  }
  const latin = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (latin.length >= 3) return SURAH_KEYS.find((s) => s.translit === latin) ?? null;
  return null;
}

export function parseRef(raw: string): Ref | null {
  const q = latinDigits(raw.trim());
  if (!q) return null;

  let m = q.match(/^(\d{1,3})\s*[:.،,\s-]\s*(\d{1,3})$/);
  if (m) {
    const s = SURAH_KEYS[Number(m[1]) - 1];
    const v = Number(m[2]);
    return s && v >= 1 && v <= s.verses ? { type: "verse", surah: s.number, verse: v } : null;
  }
  m = q.match(/^(?:صفحة|صفحه|ص|page|p)\s*(\d{1,3})$/i);
  if (m) {
    const p = Number(m[1]);
    return p >= 1 && p <= TOTAL_PAGES ? { type: "page", page: p } : null;
  }
  m = q.match(/^(?:الجزء|جزء|ج|juz)\s*(\d{1,2})$/i);
  if (m) {
    const j = Number(m[1]);
    return j >= 1 && j <= 30 ? { type: "juz", juz: j } : null;
  }
  m = q.match(/^(?:الحزب|حزب|hizb)\s*(\d{1,2})$/i);
  if (m) {
    const h = Number(m[1]);
    return h >= 1 && h <= 60 ? { type: "hizb", hizb: h } : null;
  }

  // "<surah name> [verse]"
  m = q.match(/^(.*?)\s+(\d{1,3})$/);
  if (m) {
    const s = findSurah(m[1]);
    const v = Number(m[2]);
    if (s && v >= 1 && v <= s.verses) return { type: "verse", surah: s.number, verse: v };
  }
  const s = findSurah(q);
  return s ? { type: "surah", surah: s.number } : null;
}
