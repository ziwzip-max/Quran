// Khatma plan: finish the Quran in N days, a fixed number of mushaf pages per day.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { TOTAL_PAGES } from "@/utils/pages";

export const KHATMA_KEY = "al_hifz_khatma";
export const KHATMA_DAYS = [15, 30, 60, 90] as const;

export interface Khatma {
  startedAt: number;
  days: number;
  /** Highest page the reader has marked as read. */
  donePage: number;
  reminderHour: number | null;
}

const DAY = 24 * 3600 * 1000;

export function pagesPerDay(days: number): number {
  return Math.ceil(TOTAL_PAGES / days);
}

/** Pages to read on plan day `day` (0-based): [from, to]. Spread evenly, so the last day is never empty. */
export function dayRange(days: number, day: number): [number, number] {
  const from = Math.floor((day * TOTAL_PAGES) / days) + 1;
  const to = Math.floor(((day + 1) * TOTAL_PAGES) / days);
  return [Math.min(from, TOTAL_PAGES), Math.max(to, Math.min(from, TOTAL_PAGES))];
}

/** Which plan day it is (0-based, capped to the last day). */
export function planDay(k: Khatma, now: number = Date.now()): number {
  return Math.min(Math.max(Math.floor((now - k.startedAt) / DAY), 0), k.days - 1);
}

/** Pages the reader is behind (positive) or ahead of (negative) the plan, counting what was due before today. */
export function behindBy(k: Khatma, now: number = Date.now()): number {
  const [todayStart] = dayRange(k.days, planDay(k, now));
  return todayStart - 1 - k.donePage;
}

export async function loadKhatma(): Promise<Khatma | null> {
  try {
    const raw = await AsyncStorage.getItem(KHATMA_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function saveKhatma(k: Khatma | null): Promise<void> {
  if (k) await AsyncStorage.setItem(KHATMA_KEY, JSON.stringify(k));
  else await AsyncStorage.removeItem(KHATMA_KEY);
}
