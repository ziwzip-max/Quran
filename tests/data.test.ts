import test from "node:test";
import assert from "node:assert/strict";
import { SURAHS } from "../constants/quranData";
import { THEMES_INDEX, NAMES_OF_ALLAH } from "../constants/themesIndex";
import { ADHKAR } from "../constants/adhkarData";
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
