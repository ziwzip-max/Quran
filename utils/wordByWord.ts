// Word-by-word meanings (English) and transliteration from the quran.com API,
// kept on the device after the first download of each verse.
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface WbwWord {
  arabic: string;
  meaning: string;
  translit: string;
}

const PREFIX = "al_hifz_wbw_";

export function parseWbw(data: unknown): WbwWord[] {
  const words = (data as { verse?: { words?: unknown[] } })?.verse?.words ?? [];
  return (words as Record<string, any>[])
    .filter((w) => w.char_type_name === "word")
    .map((w) => ({
      arabic: String(w.text_uthmani ?? w.text ?? ""),
      meaning: String(w.translation?.text ?? ""),
      translit: String(w.transliteration?.text ?? ""),
    }));
}

export async function fetchWordByWord(surah: number, verse: number): Promise<WbwWord[]> {
  const key = `${PREFIX}${surah}_${verse}`;
  try {
    const cached = await AsyncStorage.getItem(key);
    if (cached) return JSON.parse(cached);
  } catch {}
  const res = await fetch(
    `https://api.quran.com/api/v4/verses/by_key/${surah}:${verse}?words=true&language=en&word_fields=text_uthmani&word_translation_language=en`,
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const words = parseWbw(await res.json());
  if (words.length === 0) throw new Error("empty");
  AsyncStorage.setItem(key, JSON.stringify(words)).catch(() => {});
  return words;
}
