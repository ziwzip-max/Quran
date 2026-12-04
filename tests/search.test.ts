import test from "node:test";
import assert from "node:assert/strict";
import { parseRef } from "../utils/searchRef";
import { pageOf } from "../utils/pages";
import { matchesRoot, searchByRoot, searchFuzzy, suggestWords, editDistance } from "../utils/wordSearch";

test("references", () => {
  assert.deepEqual(parseRef("2:255"), { type: "verse", surah: 2, verse: 255 });
  assert.deepEqual(parseRef("٢:٢٥٥"), { type: "verse", surah: 2, verse: 255 });
  assert.deepEqual(parseRef("البقرة 255"), { type: "verse", surah: 2, verse: 255 });
  assert.deepEqual(parseRef("سورة الكهف"), { type: "surah", surah: 18 });
  assert.deepEqual(parseRef("كهف"), { type: "surah", surah: 18 });
  assert.deepEqual(parseRef("صفحة 50"), { type: "page", page: 50 });
  assert.deepEqual(parseRef("جزء 30"), { type: "juz", juz: 30 });
  assert.deepEqual(parseRef("حزب 60"), { type: "hizb", hizb: 60 });
  assert.equal(parseRef("2:300"), null);
  assert.equal(parseRef("صفحة 700"), null);
  assert.equal(parseRef("الصبر"), null);
});

test("pageOf", () => {
  assert.equal(pageOf(1, 1), 1);
  assert.equal(pageOf(2, 1), 2);
  assert.equal(pageOf(2, 255), 42);
  assert.equal(pageOf(112, 1), 604);
  assert.equal(pageOf(114, 6), 604);
});

test("root matching", () => {
  assert.ok(matchesRoot("اصبروا", "صبر"));
  assert.ok(matchesRoot("الصابرين", "صبر"));
  assert.ok(matchesRoot("العالمين", "علم"));
  assert.ok(!matchesRoot("برص", "صبر"));
  assert.ok(searchByRoot("صبر").length > 50);
});

test("fuzzy and suggestions", () => {
  assert.equal(editDistance("رحمن", "رحمان", 1), 1);
  const f = searchFuzzy("الرحمان");
  assert.ok(f && f.hits.length > 0);
  assert.ok(suggestWords("الرح").length > 0);
  assert.equal(searchFuzzy("زززززز"), null);
});
