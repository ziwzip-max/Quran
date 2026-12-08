import test from "node:test";
import assert from "node:assert/strict";
import { planPortions, planStatus, planVerses, formatPortion, type MemPlan } from "../utils/memPlan";
import { type PrayerLog, togglePrayer, prayerStats, tasbihTap, DEFAULT_TASBIH, hijriMonth, fastingReason, ramadanTotals } from "../utils/worship";
import { compareVersions, versionFromRelease } from "../utils/updateCheck";
import { weakestFirst, promptLength } from "../utils/verseDrill";
import { versesOfPage, pageOf } from "../utils/pages";
import { SURAHS } from "../constants/quranData";

const plan: MemPlan = { fromSurah: 78, toSurah: 80, weeks: 2, restDays: [5], start: "2026-12-07" };

test("memorisation plan covers every verse once, in order, on study days only", () => {
  const portions = planPortions(plan);
  assert.equal(portions.length, 12); // 14 days minus 2 Fridays
  const total = portions.reduce((n, p) => n + (p.portion?.count ?? 0), 0);
  assert.equal(total, planVerses(plan).length); // 40 + 46 + 42
  assert.equal(total, 128);
  assert.deepEqual(portions[0].portion!.from, { surah: 78, verse: 1 });
  assert.deepEqual(portions.at(-1)!.portion!.to, { surah: 80, verse: 42 });
  assert.ok(!portions.some((p) => new Date(p.day + "T12:00:00Z").getUTCDay() === 5));
});

test("plan status for today and a rest day", () => {
  const s = planStatus(plan, "2026-12-07");
  assert.equal(s.todayIndex, 0);
  assert.ok(s.today && s.expectedByToday === s.today.count);
  assert.equal(planStatus(plan, "2026-12-11").todayIndex, -1); // Friday
  assert.ok(planStatus(plan, "2027-01-30").finished);
  assert.match(formatPortion(s.today!), / 1–\d+$/u);
});

test("prayer toggle cycles and stats count streaks", () => {
  let log: PrayerLog = {};
  log = togglePrayer(log, "2026-12-08", "fajr");
  assert.deepEqual(log, { "2026-12-08": { fajr: "on_time" } });
  log = togglePrayer(log, "2026-12-08", "fajr");
  assert.deepEqual(log, { "2026-12-08": { fajr: "late" } });
  log = togglePrayer(log, "2026-12-08", "fajr");
  assert.deepEqual(log, { "2026-12-08": {} });
  const full = { fajr: "on_time", dhuhr: "on_time", asr: "late", maghrib: "on_time", isha: "on_time" } as const;
  const s = prayerStats({ "2026-12-06": full, "2026-12-07": full, "2026-12-08": { fajr: "on_time" } }, 7, "2026-12-08");
  assert.equal(s.streak, 2);
  assert.equal(s.done, 11);
  assert.equal(s.onTime, 9);
  assert.equal(s.perPrayer.fajr, 3);
});

test("tasbih reaches its target every 33", () => {
  let st = DEFAULT_TASBIH;
  let hits = 0;
  for (let i = 0; i < 66; i++) {
    const r = tasbihTap(st, "2026-12-08");
    st = r.state;
    if (r.reachedTarget) hits++;
  }
  assert.equal(hits, 2);
  assert.equal(st.daily["2026-12-08"], 66);
});

test("hijri month lists 29 or 30 consecutive days starting on the 1st", () => {
  const m = hijriMonth(new Date("2026-12-08T12:00:00Z"));
  assert.ok(m.days.length === 29 || m.days.length === 30, String(m.days.length));
  assert.equal(m.days[0].hijri.day, 1);
  m.days.forEach((d, i) => assert.equal(d.hijri.day, i + 1));
});

test("fasting reasons", () => {
  assert.equal(fastingReason({ year: 1448, month: 10, day: 1 }, 1), null); // Eid on a Monday
  assert.equal(fastingReason({ year: 1448, month: 12, day: 9 }, 3), "صيام يوم عرفة");
  assert.equal(fastingReason({ year: 1448, month: 5, day: 14 }, 3), "الأيام البيض");
  assert.equal(fastingReason({ year: 1448, month: 5, day: 4 }, 4), "صيام الخميس");
  assert.equal(fastingReason({ year: 1448, month: 5, day: 4 }, 2), null);
});

test("ramadan totals", () => {
  assert.deepEqual(ramadanTotals({ "1448": { "1": { fasted: true, juz: 1, taraweeh: true }, "2": { fasted: true, juz: 0.5 } } }, 1448), { fasted: 2, juz: 1.5, taraweeh: 1 });
});

test("version comparison and release parsing", () => {
  assert.equal(compareVersions("1.10.0", "1.9.9"), 1);
  assert.equal(compareVersions("1.3.0", "1.3"), 0);
  assert.equal(compareVersions("v1.2.1", "1.3.0"), -1);
  assert.equal(versionFromRelease({ name: "Al-Hifz 1.3.0 (Android, build 41)", assets: [] }), "1.3.0");
  assert.equal(versionFromRelease({ name: "x", assets: [{ name: "al-hifz-1.4.2.apk" }] }), "1.4.2");
});


test("weakest verses come first, never-drilled before drilled", () => {
  const now = Date.parse("2026-12-08T12:00:00Z");
  const order = weakestFirst({ "1:1": 3, "1:2": 1, "1:3": 1, "1:4": 2, "1:5": 0 }, { "1:2": now - 1000, "1:1": now - 1000 }, now);
  assert.deepEqual(order.map((v) => `${v.surah}:${v.verse}`), ["1:3", "1:4", "1:2", "1:1"]);
  assert.equal(promptLength(2), 1);
  assert.equal(promptLength(12), 3);
});

test("verses of a page round-trip with pageOf", () => {
  const vc = (s: number) => SURAHS[s - 1].versesCount;
  let total = 0;
  for (let p = 1; p <= 604; p++) {
    const vs = versesOfPage(p, vc);
    assert.ok(vs.length > 0, String(p));
    for (const v of vs) assert.equal(pageOf(v.surah, v.verse), p);
    total += vs.length;
  }
  assert.equal(total, 6236);
});
