import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_PLACE, type Place } from "@/utils/prayerTimes";

export const PRAYER_SETTINGS_KEY = "al_hifz_prayer";

export type AlertPrayer = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";

export interface PrayerSettings {
  place: Place;
  /** Master switch for every alert on this screen. */
  alerts: boolean;
  prayers: Record<AlertPrayer, boolean>;
  /** Minutes before the prayer for an extra reminder; 0 = none. */
  remindBefore: 0 | 5 | 10 | 15 | 30;
  silent: boolean;
  adhkarMorning: boolean;
  adhkarEvening: boolean;
  fridayKahf: boolean;
  whiteDays: boolean;
  ramadan: boolean;
  specialDays: boolean;
  /** Shifts the Hijri date by a day when the local sighting differs. */
  hijriOffset: -2 | -1 | 0 | 1 | 2;
}

export const DEFAULT_PRAYER_SETTINGS: PrayerSettings = {
  place: DEFAULT_PLACE,
  alerts: false,
  prayers: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
  remindBefore: 0,
  silent: false,
  adhkarMorning: false,
  adhkarEvening: false,
  fridayKahf: false,
  whiteDays: false,
  ramadan: false,
  specialDays: false,
  hijriOffset: 0,
};

export async function loadPrayerSettings(): Promise<PrayerSettings> {
  try {
    const raw = await AsyncStorage.getItem(PRAYER_SETTINGS_KEY);
    if (!raw) return DEFAULT_PRAYER_SETTINGS;
    const saved = JSON.parse(raw);
    return {
      ...DEFAULT_PRAYER_SETTINGS,
      ...saved,
      prayers: { ...DEFAULT_PRAYER_SETTINGS.prayers, ...(saved.prayers ?? {}) },
    };
  } catch {
    return DEFAULT_PRAYER_SETTINGS;
  }
}

const listeners = new Set<(s: PrayerSettings) => void>();

export async function savePrayerSettings(s: PrayerSettings): Promise<void> {
  await AsyncStorage.setItem(PRAYER_SETTINGS_KEY, JSON.stringify(s));
  listeners.forEach((l) => l(s));
}

/** Prayer settings, shared by every screen that uses the hook. */
export function usePrayerSettings() {
  const [settings, setSettings] = useState<PrayerSettings>(DEFAULT_PRAYER_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    loadPrayerSettings().then((s) => {
      if (alive) {
        setSettings(s);
        setLoaded(true);
      }
    });
    listeners.add(setSettings);
    return () => {
      alive = false;
      listeners.delete(setSettings);
    };
  }, []);

  const update = useCallback(
    (patch: Partial<PrayerSettings>) => {
      const next = { ...settings, ...patch };
      setSettings(next);
      return savePrayerSettings(next);
    },
    [settings],
  );

  return { settings, update, loaded };
}
