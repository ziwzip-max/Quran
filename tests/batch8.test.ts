import test from "node:test";
import assert from "node:assert/strict";
import { SURAHS } from "../constants/quranData";
import { JOURNEYS } from "../constants/journeys";
import { NAME_MEANINGS } from "../constants/namesMeanings";
import { NAMES_OF_ALLAH } from "../constants/themesIndex";
import { namesQuestion } from "../utils/namesQuiz";
import { wordOccurrences } from "../utils/arabicSearch";
import { verseTags } from "../utils/verseTags";
import { LESSON_ORDER, ruleExamples, ruleQuestion } from "../utils/tajweedLessons";

function rng(seed = 1) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

test("journey passages exist and ids are unique", () => {
  assert.equal(new Set(JOURNEYS.map((j) => j.id)).size, JOURNEYS.length);
  for (const j of JOURNEYS) {
    assert.ok(j.steps.length > 0, j.id);
    for (const st of j.steps) {
      const n = SURAHS[st.surah - 1].verses.length;
      assert.ok(st.from >= 1 && st.from <= st.to && st.to <= n, `${j.id} ${st.surah}:${st.from}-${st.to}`);
    }
  }
});

test("99 names have a meaning each, quiz never repeats a choice", () => {
  assert.equal(NAME_MEANINGS.length, NAMES_OF_ALLAH.length);
  assert.ok(NAME_MEANINGS.every((m) => m.length > 5));
  const r = rng(3);
  for (let i = 0; i < 200; i++) {
    const q = namesQuestion(r);
    assert.equal(q.choices.length, 4);
    assert.equal(new Set(q.choices).size, 4);
    assert.ok(q.choices.includes(q.answer));
    assert.ok(!q.choices.includes(0));
  }
});

test("word occurrences count whole words", () => {
  const rahim = wordOccurrences("ٱلرَّحِيمِ");
  assert.ok(rahim.count >= 30);
  assert.ok(rahim.hits.some((h) => h.surahNumber === 1 && h.verseNumber === 1));
  assert.equal(wordOccurrences("").count, 0);
});

test("verse tags come from themes and great verses", () => {
  assert.ok(verseTags(2, 255).some((t) => t.kind === "great"));
  assert.ok(verseTags(103, 2).some((t) => t.kind === "theme" && t.label === "الصبر"));
  assert.deepEqual(verseTags(2, 2000), []);
});

test("every tajweed lesson has examples and the quiz is valid", () => {
  for (const r of LESSON_ORDER) assert.ok(ruleExamples(r, 2).length === 2, r);
  const rand = rng(11);
  for (let i = 0; i < 20; i++) {
    const q = ruleQuestion(rand);
    assert.equal(new Set(q.choices).size, 4);
    assert.ok(q.choices.includes(q.answer));
    assert.ok(q.example.segments.some((g) => g.rule === q.answer));
  }
});
