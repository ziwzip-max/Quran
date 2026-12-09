import test from "node:test";
import assert from "node:assert/strict";
import { SURAHS } from "../constants/quranData";
import { planLabel, planVerses } from "../utils/memPlan";
import { neighbourQuestion, orderOk, orderPuzzle, quizPool, surahQuestion } from "../utils/quiz";
import { nextSlip, suggestedGrade, summarise } from "../utils/sessions";
import { pageLevels } from "../utils/quranMap";
import { dueVerseCount } from "../utils/verseDrill";

function rng(seed = 1) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

test("plan verse ranges", () => {
  assert.equal(planVerses({ fromSurah: 2, toSurah: 2, fromVerse: 255, toVerse: 257 }).length, 3);
  assert.equal(planVerses({ fromSurah: 1, toSurah: 2, fromVerse: 5, toVerse: 3 }).length, 3 + 3);
  const nm = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");
  assert.equal(planLabel({ fromSurah: 2, toSurah: 2, fromVerse: 1, toVerse: 20 }), `${nm(2)} 1–20`);
  assert.equal(planLabel({ fromSurah: 78, toSurah: 114 }), `${nm(78)} ← ${nm(114)}`);
});

test("quiz questions are valid", () => {
  const r = rng(7);
  const pool = quizPool({});
  assert.ok(pool.length > 500 && pool.every((p) => p.surah >= 78));
  for (let i = 0; i < 50; i++) {
    const q = neighbourQuestion(pool, r)!;
    assert.equal(Math.abs(q.answer.verse - q.shown.verse), 1);
    assert.ok(q.answer.verse >= 1 && q.answer.verse <= SURAHS[q.shown.surah - 1].versesCount);
    const s = surahQuestion(pool, r);
    assert.equal(s.choices.length, 4);
    assert.equal(new Set(s.choices).size, 4);
    assert.ok(s.choices.includes(s.verse.surah));
  }
  const p = orderPuzzle({ surah: 2, verse: 255 }, r);
  assert.equal(p.words.length, 10);
  assert.ok(orderOk(p.words, [0, 1, 2]));
  assert.ok(!orderOk(p.words, [1]));
  assert.ok(orderOk(p.words, p.words.map((_, i) => i)));
});

test("recitation session helpers", () => {
  assert.equal(nextSlip(undefined), "hesitation");
  assert.equal(nextSlip("hesitation"), "error");
  assert.equal(nextSlip("error"), undefined);
  assert.deepEqual(summarise({ "3:0": "error", "3:2": "hesitation", "1:4": "error" }), { errors: 2, hesitations: 1, weakVerses: [1, 3] });
  assert.equal(suggestedGrade(0, 0, 10), 10);
  assert.equal(suggestedGrade(2, 2, 10), 7);
  assert.equal(suggestedGrade(50, 0, 10), 0);
});

test("map and due counts", () => {
  const vc = (s: number) => SURAHS[s - 1].versesCount;
  const levels = pageLevels({ "1:1": 3, "1:2": 3, "1:3": 3, "1:4": 3, "1:5": 3, "1:6": 3, "1:7": 3 }, vc);
  assert.equal(levels.length, 604);
  assert.deepEqual(levels[0], { total: 7, learnt: 7, avg: 3 });
  assert.equal(levels[1].learnt, 0);
  const now = Date.now();
  assert.equal(dueVerseCount({ "1:1": 1, "1:2": 2, "1:3": 0 }, { "1:2": now }, now), 1);
});

test("selected passages from the user's compilation are valid", async () => {
  const { SELECTED_PASSAGES } = await import("../constants/selectedPassages");
  const { VERSE_POOL } = await import("../utils/verseOfDay");
  assert.ok(SELECTED_PASSAGES.length >= 1000);
  const keys = new Set<string>();
  for (const [s, a, b] of SELECTED_PASSAGES) {
    assert.ok(s >= 1 && s <= 114 && a >= 1 && b >= a && b <= SURAHS[s - 1].versesCount, `${s}:${a}-${b}`);
    keys.add(`${s}:${a}:${b}`);
  }
  assert.equal(keys.size, SELECTED_PASSAGES.length);
  assert.equal(new Set(VERSE_POOL.map((v) => `${v.surahNumber}:${v.verseNumber}`)).size, VERSE_POOL.length);
  assert.ok(VERSE_POOL.length > 1000);
});

test("added great verses quote their key words", async () => {
  const { GREAT_VERSES } = await import("../constants/greatVerses");
  const { normalizeText, normalizeQuery } = await import("../utils/arabicSearch");
  const text = (s: number, a: number, b: number) => SURAHS[s - 1].verses.slice(a - 1, b).map((v) => v.text).join(" ");
  const checks: [number, number, string][] = [
    [21, 83, "ايوب"], [3, 169, "احيا"], [13, 22, "صبروا"], [18, 28, "واصبر"], [9, 91, "حرج"], [24, 22, "يغفر"],
    [3, 139, "تهنوا"], [2, 216, "تكرهوا"], [9, 51, "يصيبنا"], [13, 28, "تطمين"], [20, 25, "اشرح"], [18, 10, "رشدا"],
    [3, 8, "تزغ"], [2, 201, "حسنه"], [40, 60, "استجب"], [71, 10, "غفارا"], [16, 98, "فاستعذ"], [16, 97, "طيبه"],
    [4, 58, "الامانات"], [7, 199, "العفو"], [16, 125, "بالحكمه"], [29, 46, "تجادلوا"], [60, 8, "تبروهم"], [3, 103, "واعتصموا"],
    [25, 68, "يبدل"], [2, 185, "رمضان"], [5, 6, "فاغسلوا"], [2, 233, "يرضعن"], [2, 268, "الفقر"], [9, 60, "الصدقات"],
    [2, 282, "تداينتم"], [48, 17, "الاعمي"], [62, 9, "الجمعه"], [61, 14, "انصار"], [7, 187, "الساعه"], [20, 130, "ترضي"],
    [2, 256, "اكراه"], [5, 3, "اكملت"], [3, 26, "الملك"], [31, 29, "يولج"], [16, 9, "قصد"], [27, 62, "المضطر"],
    [55, 13, "الا"], [36, 2, "الحكيم"], [41, 44, "شفا"], [10, 57, "موعظه"], [7, 204, "فاستمعوا"], [61, 6, "احمد"],
  ];
  const bad = checks.filter(([s, a, w]) => {
    const g = GREAT_VERSES.find((x) => x.surah === s && x.from <= a && a <= x.to);
    if (!g) return true;
    return !normalizeText(text(g.surah, g.from, g.to)).some((f) => f.includes(normalizeQuery(w)));
  });
  assert.deepEqual(bad.map((c) => c.join(":")), []);
  assert.ok(GREAT_VERSES.length >= 95);
  const keys = GREAT_VERSES.map((g) => `${g.surah}:${g.from}`);
  assert.equal(new Set(keys).size, keys.length);
});
