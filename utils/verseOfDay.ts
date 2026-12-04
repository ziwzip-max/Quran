import { VOD_LIST } from "@/constants/verseOfDayList";

export function getVerseOfDay(now: number = Date.now()): { surahNumber: number; verseNumber: number } {
  const dayEpoch = Math.floor(now / 86400000);
  return VOD_LIST[dayEpoch % VOD_LIST.length];
}
