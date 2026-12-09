import test from "node:test";
import assert from "node:assert/strict";
import { SURAHS } from "../constants/quranData";
import { RUQYA_VERSES, RUQYA_DUAS } from "../constants/ruqya";
import { GUIDES } from "../constants/guides";
import { computeZakat, parseAmount, EMPTY_ZAKAT } from "../utils/zakat";
import { prayerMonth } from "../utils/worship";
import { seasonOf } from "../utils/season";
import { addRecording, formatDuration } from "../utils/recordings";

test("zakat: nisab, debts and rate", () => {
  const base = { ...EMPTY_ZAKAT, goldPrice: 300 }; // nisab = 85 × 300 = 25 500
  assert.equal(computeZakat({ ...base, cash: 20000 }).due, false);
  const r = computeZakat({ ...base, cash: 30000, goldGrams: 10, debts: 4000 });
  assert.equal(r.net, 29000);
  assert.equal(r.due, true);
  assert.equal(r.zakat, 725);
  assert.equal(computeZakat({ ...EMPTY_ZAKAT, cash: 1e6 }).due, false); // no price, no nisab
  assert.equal(computeZakat({ ...EMPTY_ZAKAT, basis: "silver", silverPrice: 4, cash: 2400 }).due, true);
  assert.equal(parseAmount("١٢٣٫٥"), 123.5);
  assert.equal(parseAmount("12 500"), 12500);
  assert.equal(parseAmount("abc"), 0);
});

test("prayer month grid", () => {
  const m = prayerMonth({ "2026-02-03": { fajr: "on_time", dhuhr: "late", asr: "on_time", maghrib: "on_time", isha: "on_time" } }, 2026, 1);
  assert.equal(m.cells.length, 28);
  assert.equal(m.blanks, 1); // 1 Feb 2026 is a Sunday; the grid starts on Saturday
  assert.equal(m.fullDays, 1);
  assert.equal(m.onTime, 4);
});

test("season: Friday and Ramadan", () => {
  assert.deepEqual(seasonOf(new Date("2026-12-11T10:00:00Z")), { kind: "friday" }); // a Friday outside Ramadan
  const r = seasonOf(new Date("2026-02-25T10:00:00Z")); // Ramadan 1447
  assert.equal(r?.kind, "ramadan");
});

test("ruqya references and guides are valid", () => {
  for (const r of RUQYA_VERSES) assert.ok(r.from >= 1 && r.to >= r.from && r.to <= SURAHS[r.surah - 1].verses.length, r.title);
  assert.ok(RUQYA_DUAS.every((d) => d.text && d.source));
  assert.equal(new Set(GUIDES.map((g) => g.id)).size, GUIDES.length);
  assert.ok(GUIDES.every((g) => g.steps.length >= 3));
});

test("recordings list is capped", () => {
  const mk = (id: string) => ({ id, surah: 1, from: 1, to: 7, uri: id, durationMs: 1000, createdAt: 0 });
  const { kept, dropped } = addRecording([mk("a"), mk("b")], mk("c"), 2);
  assert.deepEqual(kept.map((r) => r.id), ["c", "a"]);
  assert.deepEqual(dropped.map((r) => r.id), ["b"]);
  assert.equal(formatDuration(65000), "1:05");
});
