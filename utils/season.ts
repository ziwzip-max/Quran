// What the home screen highlights today: Ramadan, the days just before it, or Friday.
import { hijriDate } from "@/utils/hijri";
import { tunisWeekday } from "@/utils/prayerTimes";

export type Season =
  | { kind: "ramadan"; day: number }
  | { kind: "before_ramadan"; daysLeft: number }
  | { kind: "friday" }
  | null;

export function seasonOf(now: Date, hijriOffset = 0): Season {
  const h = hijriDate(now, hijriOffset);
  if (h.month === 9) return { kind: "ramadan", day: h.day };
  if (h.month === 8 && h.day >= 15) return { kind: "before_ramadan", daysLeft: 30 - h.day };
  if (tunisWeekday(now) === 5) return { kind: "friday" };
  return null;
}
