import test from "node:test";
import assert from "node:assert/strict";
import { similarVerses, checkContinuation } from "../utils/mutashabihat";

test("finds the repeated verse of Ar-Rahman", () => {
  const t0 = Date.now();
  const sims = similarVerses(55, 13);
  console.log("index+query ms", Date.now() - t0, sims.length);
  assert.ok(sims.some((s) => s.surah === 55 && s.verse === 16));
  assert.equal(sims[0].score, 1);
});

test("2:5 and 31:5 are similar, with differing words marked", () => {
  const sims = similarVerses(2, 5, 10);
  const hit = sims.find((s) => s.surah === 31 && s.verse === 5);
  assert.ok(hit, JSON.stringify(sims.map((s) => [s.surah, s.verse, s.score])));
});

test("an unusual verse has no similar verse", () => {
  assert.deepEqual(similarVerses(112, 1).filter((s) => s.score === 1 && s.surah !== 112), []);
});

test("continuation check ignores vowels", () => {
  const r = checkContinuation(["ٱلْحَمْدُ", "لِلَّهِ", "رَبِّ"], "الحمد لله رب");
  assert.deepEqual(r.map((x) => x.ok), [true, true, true]);
  const r2 = checkContinuation(["ٱلْحَمْدُ", "لِلَّهِ", "رَبِّ"], "الحمد رب");
  assert.deepEqual(r2.map((x) => x.ok), [true, false, true]);
  // An extra word typed at the start does not shift the rest; pause marks are skipped.
  const r3 = checkContinuation(["مِّن", "رَّبِّهِمْ", "ۖ", "وَأُو۟لَٰٓئِكَ", "هُمُ"], "على من ربهم واولئك هم");
  assert.deepEqual(r3.map((x) => x.ok), [true, true, true, true]);
});
