import { computeTimes, formatTime, placeInfo, PRAYER_LABEL, tunisWeekday } from "@/utils/prayerTimes";
import { hijriDate, isWhiteDay, specialDayOf, HIJRI_MONTHS } from "@/utils/hijri";
import type { AlertPrayer, PrayerSettings } from "@/utils/prayerSettings";

export const PREFIX = "prayer:";
const DAYS_AHEAD = 7;

export interface Planned {
  id: string;
  at: Date;
  title: string;
  body: string;
  url?: string;
}

/** Everything that should ring in the next days, from the settings. Pure, so it can be tested. */
export function planAlerts(s: PrayerSettings, now: Date): Planned[] {
  const { name, lat, lon } = placeInfo(s.place);
  const out: Planned[] = [];
  const mins = (d: Date, m: number) => new Date(d.getTime() + m * 60000);

  for (let i = 0; i < DAYS_AHEAD; i++) {
    const day = new Date(now.getTime() + i * 24 * 3600 * 1000);
    const t = computeTimes(lat, lon, day);
    const h = hijriDate(day, s.hijriOffset);
    const stamp = `${h.year}-${h.month}-${h.day}`;
    const dayKey = day.toISOString().slice(0, 10);

    for (const key of ["fajr", "dhuhr", "asr", "maghrib", "isha"] as AlertPrayer[]) {
      if (!s.prayers[key]) continue;
      const time = t[key];
      out.push({
        id: `${PREFIX}${dayKey}:${key}`,
        at: time,
        title: `حان وقت صلاة ${PRAYER_LABEL[key]}`,
        body: `${formatTime(time)} • ${name}`,
      });
      if (s.remindBefore > 0) {
        out.push({
          id: `${PREFIX}${dayKey}:${key}:pre`,
          at: mins(time, -s.remindBefore),
          title: `بقي ${s.remindBefore} دقيقة على صلاة ${PRAYER_LABEL[key]}`,
          body: `${formatTime(time)} • ${name}`,
        });
      }
    }

    if (s.adhkarMorning) {
      out.push({
        id: `${PREFIX}${dayKey}:adhkar-am`,
        at: mins(t.sunrise, 20),
        title: "أذكار الصباح",
        body: "ابدأ يومك بذكر الله",
      });
    }
    if (s.adhkarEvening) {
      out.push({
        id: `${PREFIX}${dayKey}:adhkar-pm`,
        at: mins(t.asr, 60),
        title: "أذكار المساء",
        body: "لا تنس أذكار المساء",
      });
    }
    if (s.fridayKahf && tunisWeekday(day) === 5) {
      out.push({
        id: `${PREFIX}${dayKey}:kahf`,
        at: mins(t.sunrise, 30),
        title: "يوم الجمعة",
        body: "اقرأ سورة الكهف وأكثر من الصلاة على النبي ﷺ",
        url: "/surah/18",
      });
    }
    if (s.ramadan && h.month === 9) {
      out.push({
        id: `${PREFIX}${dayKey}:imsak`,
        at: mins(t.fajr, -10),
        title: "الإمساك",
        body: `الفجر ${formatTime(t.fajr)} • ${name}`,
      });
      out.push({
        id: `${PREFIX}${dayKey}:iftar`,
        at: t.maghrib,
        title: "حان وقت الإفطار",
        body: `${formatTime(t.maghrib)} • ${name}`,
      });
    }
    if (s.whiteDays) {
      // Reminder the evening before each white day (and the day itself falls on 13-15).
      const next = hijriDate(new Date(day.getTime() + 24 * 3600 * 1000), s.hijriOffset);
      if (isWhiteDay(next)) {
        out.push({
          id: `${PREFIX}${dayKey}:white`,
          at: mins(t.isha, 30),
          title: "الأيام البيض",
          body: `غدًا ${next.day} ${HIJRI_MONTHS[next.month - 1]}: صيام الأيام البيض`,
        });
      }
    }
    if (s.specialDays) {
      const special = specialDayOf(h);
      if (special) {
        out.push({
          id: `${PREFIX}${dayKey}:special:${stamp}`,
          at: mins(t.sunrise, 10),
          title: special,
          body: `${h.day} ${HIJRI_MONTHS[h.month - 1]} ${h.year}`,
        });
      }
    }
  }
  return out.filter((p) => p.at.getTime() > now.getTime()).sort((a, b) => a.at.getTime() - b.at.getTime());
}

