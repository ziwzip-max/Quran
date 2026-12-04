import test from "node:test";
import assert from "node:assert/strict";
import { computeTimes, formatTime, nextPrayer, qiblaBearing, nearestCity, tunisDate } from "../utils/prayerTimes";
import { hijriDate } from "../utils/hijri";

test("Tunis times are in the right order and plausible", () => {
  const t = computeTimes(36.8065, 10.1815, new Date("2026-12-04T10:00:00Z"));
  const hm = (d: Date) => formatTime(d);
  // December in Tunis: Fajr ~05:35, Dhuhr ~11:45, Maghrib ~17:05 (Tunisian time).
  assert.ok(hm(t.fajr) > "05:00" && hm(t.fajr) < "06:15", hm(t.fajr));
  assert.ok(hm(t.dhuhr) > "11:30" && hm(t.dhuhr) < "12:15", hm(t.dhuhr));
  assert.ok(hm(t.maghrib) > "16:45" && hm(t.maghrib) < "17:30", hm(t.maghrib));
  const order = [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha].map((d) => d.getTime());
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test("next prayer wraps to tomorrow's Fajr after Isha", () => {
  const n = nextPrayer(36.8065, 10.1815, new Date("2026-12-04T22:30:00Z"));
  assert.equal(n.key, "fajr");
  assert.ok(n.time.getTime() > new Date("2026-12-04T22:30:00Z").getTime());
});

test("Tunisian date follows UTC+1", () => {
  assert.deepEqual(tunisDate(new Date("2026-12-04T23:30:00Z")), { y: 2026, m: 12, d: 5 });
});

test("qibla from Tunis points east-south-east", () => {
  const q = qiblaBearing(36.8065, 10.1815);
  assert.ok(q > 100 && q < 120, String(q));
});

test("nearest city", () => {
  assert.equal(nearestCity(34.74, 10.76).id, "sfax");
});

test("hijri date is sane", () => {
  const h = hijriDate(new Date("2026-12-04T10:00:00Z"));
  assert.equal(h.year, 1448);
  assert.ok(h.month >= 5 && h.month <= 7);
});

import { planAlerts } from "../utils/prayerPlan";
import { DEFAULT_PRAYER_SETTINGS } from "../utils/prayerSettings";

test("alert plan: five prayers a day, only in the future, sorted", () => {
  const now = new Date("2026-12-04T10:00:00Z");
  const plan = planAlerts({ ...DEFAULT_PRAYER_SETTINGS, alerts: true }, now);
  assert.ok(plan.length >= 5 * 6 && plan.length <= 5 * 8, String(plan.length));
  assert.ok(plan.every((p) => p.at.getTime() > now.getTime()));
  assert.deepEqual(plan.map((p) => p.at.getTime()), plan.map((p) => p.at.getTime()).sort((a, b) => a - b));
  assert.equal(new Set(plan.map((p) => p.id)).size, plan.length);
});

test("alert plan: reminders and Friday Kahf", () => {
  const now = new Date("2026-12-03T00:00:00Z"); // Thursday; Friday 4th is in range
  const base = { ...DEFAULT_PRAYER_SETTINGS, alerts: true, remindBefore: 10 as const, fridayKahf: true };
  const plan = planAlerts(base, now);
  assert.ok(plan.some((p) => p.id.endsWith(":pre")));
  assert.ok(plan.some((p) => p.id.endsWith(":kahf") && p.url === "/surah/18"));
});
