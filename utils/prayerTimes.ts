// Prayer times for Tunisia, computed on the device (no network, no account).
// Method: Fajr and Isha at 18°, the angle used in Tunisia. Asr uses the standard shadow length of 1.
import { CalculationParameters, Coordinates, Madhab, PrayerTimes, Qibla } from "adhan";

export type PrayerKey = "fajr" | "sunrise" | "dhuhr" | "asr" | "maghrib" | "isha";

export const PRAYER_LABEL: Record<PrayerKey, string> = {
  fajr: "الفجر",
  sunrise: "الشروق",
  dhuhr: "الظهر",
  asr: "العصر",
  maghrib: "المغرب",
  isha: "العشاء",
};

export const PRAYER_ORDER: PrayerKey[] = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];

export interface TunisiaCity {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

/** The 24 governorates, at their capital. */
export const TUNISIA_CITIES: TunisiaCity[] = [
  { id: "tunis", name: "تونس", lat: 36.8065, lon: 10.1815 },
  { id: "ariana", name: "أريانة", lat: 36.8625, lon: 10.1956 },
  { id: "ben-arous", name: "بن عروس", lat: 36.7531, lon: 10.2189 },
  { id: "manouba", name: "منوبة", lat: 36.8101, lon: 10.0863 },
  { id: "nabeul", name: "نابل", lat: 36.4513, lon: 10.7357 },
  { id: "zaghouan", name: "زغوان", lat: 36.4029, lon: 10.1429 },
  { id: "bizerte", name: "بنزرت", lat: 37.2744, lon: 9.8739 },
  { id: "beja", name: "باجة", lat: 36.7256, lon: 9.1817 },
  { id: "jendouba", name: "جندوبة", lat: 36.5011, lon: 8.7802 },
  { id: "kef", name: "الكاف", lat: 36.1826, lon: 8.7148 },
  { id: "siliana", name: "سليانة", lat: 36.0849, lon: 9.3708 },
  { id: "sousse", name: "سوسة", lat: 35.8256, lon: 10.6369 },
  { id: "monastir", name: "المنستير", lat: 35.7643, lon: 10.8113 },
  { id: "mahdia", name: "المهدية", lat: 35.5047, lon: 11.0622 },
  { id: "sfax", name: "صفاقس", lat: 34.7406, lon: 10.7603 },
  { id: "kairouan", name: "القيروان", lat: 35.6781, lon: 10.0963 },
  { id: "kasserine", name: "القصرين", lat: 35.1676, lon: 8.8365 },
  { id: "sidi-bouzid", name: "سيدي بوزيد", lat: 35.0382, lon: 9.4849 },
  { id: "gabes", name: "قابس", lat: 33.8815, lon: 10.0982 },
  { id: "medenine", name: "مدنين", lat: 33.3549, lon: 10.5055 },
  { id: "tataouine", name: "تطاوين", lat: 32.9297, lon: 10.4518 },
  { id: "gafsa", name: "قفصة", lat: 34.425, lon: 8.7842 },
  { id: "tozeur", name: "توزر", lat: 33.9197, lon: 8.1335 },
  { id: "kebili", name: "قبلي", lat: 33.7044, lon: 8.969 },
];

export type Place =
  | { kind: "city"; id: string }
  | { kind: "gps"; lat: number; lon: number; label: string };

export const DEFAULT_PLACE: Place = { kind: "city", id: "tunis" };

export function placeInfo(place: Place): { name: string; lat: number; lon: number } {
  if (place.kind === "gps") return { name: place.label, lat: place.lat, lon: place.lon };
  const c = TUNISIA_CITIES.find((x) => x.id === place.id) ?? TUNISIA_CITIES[0];
  return { name: c.name, lat: c.lat, lon: c.lon };
}

// Tunisia has had no daylight saving time since 2008: always UTC+1.
const TUNIS_OFFSET_MS = 60 * 60 * 1000;

/** Calendar date (year, month 1-12, day) in Tunisia at the given instant. */
export function tunisDate(at: Date): { y: number; m: number; d: number } {
  const t = new Date(at.getTime() + TUNIS_OFFSET_MS);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** Day of week (0 = Sunday) in Tunisia. */
export function tunisWeekday(at: Date): number {
  return new Date(at.getTime() + TUNIS_OFFSET_MS).getUTCDay();
}

/** "HH:MM" in Tunisian time. */
export function formatTime(at: Date): string {
  const t = new Date(at.getTime() + TUNIS_OFFSET_MS);
  return `${String(t.getUTCHours()).padStart(2, "0")}:${String(t.getUTCMinutes()).padStart(2, "0")}`;
}

function params(): CalculationParameters {
  const p = new CalculationParameters("Other", 18, 18);
  p.madhab = Madhab.Shafi;
  return p;
}

/** The six times of the Tunisian calendar day that contains `at`. */
export function computeTimes(lat: number, lon: number, at: Date): Record<PrayerKey, Date> {
  const { y, m, d } = tunisDate(at);
  // adhan reads the calendar day from the date's local components.
  const day = new Date(y, m - 1, d, 12, 0, 0);
  const t = new PrayerTimes(new Coordinates(lat, lon), day, params());
  return { fajr: t.fajr, sunrise: t.sunrise, dhuhr: t.dhuhr, asr: t.asr, maghrib: t.maghrib, isha: t.isha };
}

/** Next prayer (not the sunrise) after `now`, looking into tomorrow if needed. */
export function nextPrayer(lat: number, lon: number, now: Date): { key: PrayerKey; time: Date } {
  const today = computeTimes(lat, lon, now);
  for (const key of PRAYER_ORDER) {
    if (key !== "sunrise" && today[key].getTime() > now.getTime()) return { key, time: today[key] };
  }
  const tomorrow = computeTimes(lat, lon, new Date(now.getTime() + 24 * 3600 * 1000));
  return { key: "fajr", time: tomorrow.fajr };
}

/** "2 س 15 د" style countdown in Arabic. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} د`;
  return `${h} س ${m} د`;
}

/** Qibla bearing in degrees clockwise from true north. */
export function qiblaBearing(lat: number, lon: number): number {
  return Qibla(new Coordinates(lat, lon));
}

/** Distance in km between two points (haversine), to pick the nearest city for a GPS fix. */
export function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const r = Math.PI / 180;
  const dLat = (bLat - aLat) * r;
  const dLon = (bLon - aLon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export function nearestCity(lat: number, lon: number): TunisiaCity {
  return TUNISIA_CITIES.reduce((best, c) =>
    distanceKm(lat, lon, c.lat, c.lon) < distanceKm(lat, lon, best.lat, best.lon) ? c : best,
  );
}
