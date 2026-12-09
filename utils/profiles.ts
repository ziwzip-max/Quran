// Several people on one device: each profile keeps its own copy of the app's
// data. The active profile's data lives in the usual keys; switching saves it
// under the profile and loads the other one's.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ALL_DATA_KEYS } from "@/utils/dataKeys";

export const PROFILES_KEY = "al_hifz_profiles";
export const KIDS_STARS_KEY = "al_hifz_kids_stars";
const DATA_PREFIX = "al_hifz_profile_data_";

export interface Profile {
  id: string;
  name: string;
  kid: boolean;
}

export interface Profiles {
  active: string;
  list: Profile[];
}

export const DEFAULT_PROFILES: Profiles = { active: "main", list: [{ id: "main", name: "أنا", kid: false }] };

export async function loadProfiles(): Promise<Profiles> {
  try {
    const raw = await AsyncStorage.getItem(PROFILES_KEY);
    const p = raw ? (JSON.parse(raw) as Profiles) : null;
    return p?.list?.length ? p : DEFAULT_PROFILES;
  } catch {
    return DEFAULT_PROFILES;
  }
}

async function saveProfiles(p: Profiles) {
  await AsyncStorage.setItem(PROFILES_KEY, JSON.stringify(p));
}

/** Pure: the profiles after adding one (ids are unique, names trimmed). */
export function withProfile(p: Profiles, name: string, kid: boolean, id: string = `p${Date.now()}`): Profiles {
  const clean = name.trim() || (kid ? "طفل" : "ملف جديد");
  return { ...p, list: [...p.list, { id, name: clean, kid }] };
}

export async function addProfile(name: string, kid: boolean): Promise<Profiles> {
  const next = withProfile(await loadProfiles(), name, kid);
  await saveProfiles(next);
  return next;
}

/** Saves the active profile's data aside, then loads `id`'s data (empty for a new profile). */
export async function switchProfile(id: string): Promise<Profiles> {
  const p = await loadProfiles();
  if (id === p.active || !p.list.some((x) => x.id === id)) return p;
  const keys = [...ALL_DATA_KEYS];
  const current = await AsyncStorage.multiGet(keys);
  const snapshot: Record<string, string> = {};
  for (const [k, v] of current) if (v !== null) snapshot[k] = v;
  await AsyncStorage.setItem(DATA_PREFIX + p.active, JSON.stringify(snapshot));

  let target: Record<string, string> = {};
  try {
    const raw = await AsyncStorage.getItem(DATA_PREFIX + id);
    if (raw) target = JSON.parse(raw);
  } catch {}
  await AsyncStorage.multiRemove(keys.filter((k) => !(k in target)));
  const pairs = Object.entries(target).filter(([k]) => keys.includes(k));
  if (pairs.length) await AsyncStorage.multiSet(pairs);
  await AsyncStorage.removeItem(DATA_PREFIX + id);

  const next = { ...p, active: id };
  await saveProfiles(next);
  return next;
}

export async function removeProfile(id: string): Promise<Profiles> {
  const p = await loadProfiles();
  if (id === p.active) return p;
  await AsyncStorage.removeItem(DATA_PREFIX + id);
  const next = { ...p, list: p.list.filter((x) => x.id !== id) };
  await saveProfiles(next);
  return next;
}

export async function renameProfile(id: string, name: string): Promise<Profiles> {
  const p = await loadProfiles();
  const next = { ...p, list: p.list.map((x) => (x.id === id ? { ...x, name: name.trim() || x.name } : x)) };
  await saveProfiles(next);
  return next;
}
