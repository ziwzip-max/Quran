// Hijri date. Uses the platform's Umm al-Qura calendar when available, otherwise the tabular
// civil calendar. Local moon sighting can differ by a day, hence the user-set offset.
import { tunisDate } from "@/utils/prayerTimes";

export const HIJRI_MONTHS = [
  "محرم", "صفر", "ربيع الأول", "ربيع الثاني", "جمادى الأولى", "جمادى الآخرة",
  "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة",
];

export interface HijriDate {
  year: number;
  month: number; // 1-12
  day: number;
}

function civilFromGregorian(y: number, m: number, d: number): HijriDate {
  // Gregorian → Julian day → tabular Islamic (epoch 1948439.5).
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  const jdn = d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  const l = jdn - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  const l2 = l - 10631 * n + 354;
  const j = Math.floor((10985 - l2) / 5316) * Math.floor((50 * l2) / 17719) + Math.floor(l2 / 5670) * Math.floor((43 * l2) / 15238);
  const l3 = l2 - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const month = Math.floor((24 * l3) / 709);
  const day = l3 - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { year, month, day };
}

/** Hijri date for a Tunisian calendar day, shifted by `offset` days (-2..2). */
export function hijriDate(at: Date, offset = 0): HijriDate {
  const { y, m, d } = tunisDate(new Date(at.getTime() + offset * 24 * 3600 * 1000));
  try {
    const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
      day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC",
    }).formatToParts(new Date(Date.UTC(y, m - 1, d, 12)));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const out = { year: get("year"), month: get("month"), day: get("day") };
    if (out.year > 1300 && out.month >= 1 && out.month <= 12 && out.day >= 1) return out;
  } catch {}
  return civilFromGregorian(y, m, d);
}

export function formatHijri(h: HijriDate): string {
  return `${h.day} ${HIJRI_MONTHS[h.month - 1]} ${h.year}`;
}

export interface SpecialDay {
  month: number;
  day: number;
  label: string;
}

export const SPECIAL_DAYS: SpecialDay[] = [
  { month: 1, day: 1, label: "رأس السنة الهجرية" },
  { month: 1, day: 10, label: "يوم عاشوراء" },
  { month: 3, day: 12, label: "المولد النبوي الشريف" },
  { month: 7, day: 27, label: "ذكرى الإسراء والمعراج" },
  { month: 8, day: 15, label: "ليلة النصف من شعبان" },
  { month: 9, day: 1, label: "أول رمضان" },
  { month: 9, day: 27, label: "ليلة القدر (الأرجح)" },
  { month: 10, day: 1, label: "عيد الفطر" },
  { month: 12, day: 9, label: "يوم عرفة" },
  { month: 12, day: 10, label: "عيد الأضحى" },
];

export function specialDayOf(h: HijriDate): string | null {
  return SPECIAL_DAYS.find((s) => s.month === h.month && s.day === h.day)?.label ?? null;
}

/** White days (the 13th, 14th and 15th) are recommended fasting days; Ramadan is excluded. */
export function isWhiteDay(h: HijriDate): boolean {
  return h.month !== 9 && h.day >= 13 && h.day <= 15;
}
