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
