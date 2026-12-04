import AsyncStorage from "@react-native-async-storage/async-storage";

export const WIDGET_DATA_KEY = "al_hifz_widget";

/** Small summary the app saves for the home-screen widgets (they run outside the app screens). */
export interface WidgetData {
  dueCount: number;
}

export async function loadWidgetData(): Promise<WidgetData> {
  try {
    const raw = await AsyncStorage.getItem(WIDGET_DATA_KEY);
    if (raw) return { dueCount: 0, ...JSON.parse(raw) };
  } catch {}
  return { dueCount: 0 };
}

export async function saveWidgetData(patch: Partial<WidgetData>): Promise<void> {
  const current = await loadWidgetData();
  await AsyncStorage.setItem(WIDGET_DATA_KEY, JSON.stringify({ ...current, ...patch }));
}
