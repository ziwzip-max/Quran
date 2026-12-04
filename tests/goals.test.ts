import test from "node:test";
import assert from "node:assert/strict";
import { streaks, lastDays } from "../utils/goals";
import { dayRange, pagesPerDay, planDay, behindBy } from "../utils/khatma";
import { buildQuiz } from "../utils/listenQuiz";

const now = Date.parse("2026-12-04T12:00:00Z");

test("streak counts back from today, or yesterday if today is not done", () => {
  const counts = { "2026-12-04": 6, "2026-12-03": 5, "2026-12-02": 9, "2026-12-01": 1 };
  assert.deepEqual(streaks(counts, 5, now), { current: 3, best: 3 });
  assert.equal(streaks({ "2026-12-03": 5, "2026-12-02": 5 }, 5, now).current, 2);
  assert.equal(streaks({ "2026-12-02": 5 }, 5, now).current, 0);
});

test("best streak survives a gap", () => {
  const counts = { "2026-11-01": 5, "2026-11-02": 5, "2026-11-03": 5, "2026-12-04": 5 };
  assert.deepEqual(streaks(counts, 5, now), { current: 1, best: 3 });
});

test("last days", () => {
  const d = lastDays({ "2026-12-04": 7 }, 3, now);
  assert.deepEqual(d.map((x) => x.count), [0, 0, 7]);
});


test("khatma plan covers all 604 pages", () => {
  assert.equal(pagesPerDay(30), 21);
  assert.deepEqual(dayRange(30, 0), [1, 20]);
  assert.deepEqual(dayRange(30, 29), [584, 604]);
  const k = { startedAt: now - 2 * 24 * 3600 * 1000, days: 30, donePage: 30, reminderHour: null };
  assert.equal(planDay(k, now), 2);
  assert.equal(behindBy(k, now), 40 - 30);
  assert.equal(planDay(k, now + 400 * 24 * 3600 * 1000), 29);
});


test("listening quiz: 4 distinct options including the answer", () => {
  const q = buildQuiz(10, [{ surahNumber: 1, verseNumber: 2 }]);
  assert.equal(q.length, 10);
  for (const item of q) {
    assert.equal(item.options.length, 4);
    assert.ok(item.options.includes(item.answer));
    assert.equal(new Set(item.options.map((o) => `${o.surahNumber}:${o.verseNumber}`)).size, 4);
  }
});
