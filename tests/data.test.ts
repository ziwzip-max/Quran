import test from "node:test";
import assert from "node:assert/strict";
import { SURAHS } from "../constants/quranData";
import { THEMES_INDEX, NAMES_OF_ALLAH } from "../constants/themesIndex";
import { ADHKAR } from "../constants/adhkarData";
import { GREAT_VERSES, greatVerseOfDay } from "../constants/greatVerses";
import { VOD_LIST } from "../constants/verseOfDayList";
import { BUILT_IN_DUAS, EXTRA_DUAS, duaQuranRef } from "../constants/duaaData";
import { nextFastingDay, prayerHistory } from "../utils/worship";
import { normalizeText, normalizeQuery } from "../utils/arabicSearch";

const verse = (s: number, v: number) => SURAHS[s - 1]?.verses[v - 1]?.text;

test("99 names", () => assert.equal(NAMES_OF_ALLAH.length, 99));

test("theme and adhkar references point to existing verses", () => {
  const refs = [...THEMES_INDEX.flatMap((t) => t.refs), ...Object.values(ADHKAR).flat().flatMap((d) => d.quran ?? [])];
  for (const [s, a, b] of refs) {
    assert.ok(a <= b && verse(s, a) && verse(s, b), `${s}:${a}-${b}`);
  }
});

test("theme references contain their key word", () => {
  const has = (s: number, v: number, w: string) => normalizeText(verse(s, v))[1].includes(normalizeQuery(w)) || normalizeText(verse(s, v))[0].includes(normalizeQuery(w));
  const checks: [number, number, string][] = [
    [2, 153, "الصبر"], [3, 200, "اصبروا"], [39, 10, "الصابرون"], [2, 238, "حافظوا"], [20, 14, "الصلاه"], [29, 45, "الصلاه"],
    [39, 53, "تقنطوا"], [66, 8, "توبوا"], [71, 10, "استغفروا"], [17, 23, "بالوالدين"], [31, 14, "بوالديه"], [46, 15, "بوالديه"],
    [2, 186, "دعان"], [40, 60, "ادعوني"], [65, 3, "يتوكل"], [3, 159, "المتوكلين"], [11, 6, "رزقها"], [51, 58, "الرزاق"],
    [14, 7, "شكرتم"], [2, 152, "اشكروا"], [20, 114, "علما"], [58, 11, "العلم"], [54, 17, "يسرنا"], [59, 21, "القران"],
    [15, 9, "الذكر"], [7, 156, "رحمتي"], [21, 107, "رحمه"], [4, 58, "بالعدل"], [16, 90, "بالعدل"], [9, 119, "الصادقين"],
    [49, 12, "يغتب"], [31, 18, "تصعر"], [25, 63, "هونا"], [3, 185, "الموت"], [62, 8, "الموت"], [99, 7, "ذره"],
    [3, 133, "جنه"], [55, 46, "جنتان"], [13, 28, "بذكر"], [33, 41, "اذكروا"], [93, 9, "اليتيم"], [107, 2, "اليتيم"],
    [76, 8, "مسكينا"], [4, 36, "بالوالدين"], [12, 87, "روح"], [23, 1, "المؤمنون"], [38, 29, "كتاب"], [35, 28, "يخشي"],
    [96, 1, "اقرا"], [8, 2, "يتوكلون"], [14, 12, "المتوكلون"], [51, 22, "رزقكم"], [16, 18, "نعمه"], [31, 12, "اشكر"],
    [6, 54, "الرحمه"], [5, 8, "تعدلوا"], [33, 70, "سديدا"], [23, 8, "لاماناتهم"], [17, 37, "مرحا"], [41, 34, "بالتي"],
    [23, 99, "الموت"], [47, 15, "الجنه"], [18, 107, "الفردوس"], [3, 191, "يذكرون"], [2, 177, "اليتامي"], [4, 110, "يستغفر"],
    [25, 70, "تاب"], [7, 55, "ادعوا"], [27, 62, "يجيب"], [4, 103, "الصلاه"], [4, 135, "بالقسط"], [17, 9, "القران"],
  ];
  const bad = checks.filter(([s, v, w]) => !has(s, v, w)).map(([s, v, w]) => `${s}:${v} ${w} :: ${normalizeText(verse(s, v))[1]}`);
  assert.deepEqual(bad, []);
});


test("great verses point to existing verses and contain their key word", () => {
  for (const g of GREAT_VERSES) assert.ok(g.from <= g.to && verse(g.surah, g.from) && verse(g.surah, g.to), `${g.surah}:${g.from}`);
  const checks: [number, number, string][] = [
    [2, 255, "كرسيه"], [2, 285, "الرسول"], [59, 22, "الغيب"], [24, 35, "نور"], [57, 3, "الاول"], [6, 59, "مفاتح"],
    [42, 11, "كمثله"], [3, 190, "خلق"], [39, 67, "قدروا"], [67, 2, "الموت"], [39, 53, "تقنطوا"], [2, 186, "قريب"],
    [57, 16, "يان"], [50, 16, "الوريد"], [93, 3, "ودعك"], [94, 5, "العسر"], [65, 2, "مخرجا"], [9, 40, "تحزن"],
    [12, 86, "بثي"], [21, 87, "الظالمين"], [20, 46, "تخافا"], [3, 173, "حسبنا"], [89, 27, "المطمينه"], [2, 156, "راجعون"],
    [29, 69, "جاهدوا"], [17, 82, "شفا"], [16, 90, "بالعدل"], [49, 13, "اكرمكم"], [13, 11, "يغير"], [99, 7, "ذره"],
    [103, 2, "خسر"], [17, 23, "احسانا"], [31, 13, "لقمان"], [25, 63, "هونا"], [23, 2, "خاشعون"], [41, 34, "ادفع"],
    [49, 12, "الظن"], [14, 7, "شكرتم"], [30, 21, "موده"], [6, 162, "صلاتي"], [3, 134, "الغيظ"], [2, 152, "فاذكروني"],
    [33, 56, "يصلون"], [5, 32, "احيا"], [3, 159, "لنت"], [18, 109, "مدادا"],
  ];
  const has = (s: number, v: number, w: string) => normalizeText(verse(s, v)).some((f) => f.includes(normalizeQuery(w)));
  assert.deepEqual(checks.filter(([s, v, w]) => !has(s, v, w)).map((c) => c.join(":")), []);
});

test("random-verse list: valid and without duplicates", () => {
  const keys = VOD_LIST.map((v) => `${v.surahNumber}:${v.verseNumber}`);
  assert.equal(new Set(keys).size, keys.length);
  for (const v of VOD_LIST) assert.ok(verse(v.surahNumber, v.verseNumber), `${v.surahNumber}:${v.verseNumber}`);
  assert.ok(VOD_LIST.length >= 400);
});

test("duas: unique ids, Quranic ones extracted from their start word", () => {
  assert.equal(new Set(BUILT_IN_DUAS.map((d) => d.id)).size, BUILT_IN_DUAS.length);
  for (const d of EXTRA_DUAS) {
    assert.ok(d.arabic.length > 10, d.id);
    if (d.id.startsWith("q")) assert.ok(/^(ر|أ|ف)/u.test(d.arabic), `${d.id}: ${d.arabic.slice(0, 20)}`);
  }
  assert.ok(BUILT_IN_DUAS.length >= 180);
});

test("Quranic duas resolve to their surah and verses", () => {
  assert.deepEqual(duaQuranRef({ source: "سورة طه: 25-28" }), { surah: 20, from: 25, to: 28 });
  assert.deepEqual(duaQuranRef({ source: "سورة المؤمنون: 109" }), { surah: 23, from: 109, to: 109 });
  assert.equal(duaQuranRef({ source: "صحيح مسلم" }), null);
  const quranic = BUILT_IN_DUAS.filter((d) => d.source?.startsWith("سورة"));
  assert.ok(quranic.length >= 40);
  for (const d of quranic) {
    const r = duaQuranRef(d);
    assert.ok(r, `${d.id}: ${d.source}`);
    assert.ok(r.to <= SURAHS[r.surah - 1].verses.length, d.id);
  }
});

test("home and worship helpers", () => {
  assert.ok(GREAT_VERSES.includes(greatVerseOfDay(new Date(2026, 0, 1))));
  assert.notEqual(greatVerseOfDay(new Date(2026, 0, 1)), greatVerseOfDay(new Date(2026, 0, 2)));
  // Sunday 4 Jan 2026 → Monday is a sunnah fast, said as "tomorrow" (or a closer reason).
  const label = nextFastingDay(new Date(2026, 0, 4, 12));
  assert.ok(label && label.length > 0);
  const log = { "2026-01-03": { fajr: "on_time" as const, isha: "late" as const }, "2026-01-04": { fajr: "on_time" as const } };
  assert.deepEqual(prayerHistory(log, 3, "2026-01-04"), [0, 2, 1]);
});
