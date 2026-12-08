// Tafsir books and asbab al-nuzul. Al-Muyassar comes from api.alquran.cloud
// (whole surah, already used by the app); the others come per verse from the
// open spa5k/tafsir_api dataset on GitHub. Each verse is kept on the device
// after its first download.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { EDITIONS, fetchEditionSurah } from "@/utils/quranTexts";

export const TAFSIR_SOURCE_KEY = "al_hifz_tafsir_source";

export interface TafsirSource {
  id: string;
  label: string;
  /** spa5k slug; null = Al-Muyassar from alquran.cloud. */
  slug: string | null;
  rtl: boolean;
  credit: string;
}

export const TAFSIR_SOURCES: TafsirSource[] = [
  { id: "muyassar", label: "الميسر", slug: null, rtl: true, credit: "التفسير الميسر — مجمع الملك فهد" },
  { id: "saadi", label: "السعدي", slug: "ar-tafsir-as-saadi", rtl: true, credit: "تيسير الكريم الرحمن — عبد الرحمن السعدي" },
  { id: "ibnkathir", label: "ابن كثير", slug: "ar-tafsir-ibn-kathir", rtl: true, credit: "تفسير القرآن العظيم — ابن كثير" },
  { id: "tabari", label: "الطبري", slug: "ar-tafsir-al-tabari", rtl: true, credit: "جامع البيان — الطبري" },
  { id: "baghawi", label: "البغوي", slug: "ar-tafsir-al-baghawi", rtl: true, credit: "معالم التنزيل — البغوي" },
  { id: "qurtubi", label: "القرطبي", slug: "ar-tafseer-al-qurtubi", rtl: true, credit: "الجامع لأحكام القرآن — القرطبي" },
  { id: "jalalayn", label: "الجلالين", slug: "ar-tafsir-al-jalalayn", rtl: true, credit: "تفسير الجلالين" },
  { id: "mukhtasar", label: "المختصر", slug: "ar-tafsir-al-mukhtasar", rtl: true, credit: "المختصر في التفسير — مركز تفسير" },
  { id: "fr", label: "Français", slug: "french-mokhtasar", rtl: false, credit: "Al-Mukhtasar (abrégé) — Centre Tafsir" },
  { id: "asbab", label: "أسباب النزول", slug: "en-asbab-al-nuzul-by-al-wahidi", rtl: false, credit: "Asbab al-Nuzul — al-Wahidi (English)" },
];

const BASE = "https://raw.githubusercontent.com/spa5k/tafsir_api/main/tafsir";
const PREFIX = "al_hifz_tf_";
// Android's AsyncStorage keeps each value in one row (≈2 MB max): very long commentaries are not cached.
const MAX_CACHED = 400_000;

export function cleanTafsir(text: string): string {
  return text
    .replace(/<br\s*\/?>/giu, "\n")
    .replace(/<\/p>/giu, "\n\n")
    .replace(/<[^>]+>/gu, "")
    .replace(/&nbsp;/gu, " ")
    .replace(/&quot;/gu, '"')
    .replace(/&amp;/gu, "&")
    .replace(/\n{3,}/gu, "\n\n")
    .trim();
}

export async function fetchTafsir(source: TafsirSource, surah: number, verse: number): Promise<string> {
  if (!source.slug) {
    const v = await fetchEditionSurah(EDITIONS.tafsir, surah);
    return v[verse - 1] ?? "";
  }
  const key = `${PREFIX}${source.id}_${surah}_${verse}`;
  try {
    const cached = await AsyncStorage.getItem(key);
    if (cached !== null) return cached;
  } catch {}
  const res = await fetch(`${BASE}/${source.slug}/${surah}/${verse}.json`);
  if (res.status === 404) return "";
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const text = cleanTafsir(String(data?.text ?? ""));
  if (text.length < MAX_CACHED) AsyncStorage.setItem(key, text).catch(() => {});
  return text;
}
