import test from "node:test";
import assert from "node:assert/strict";
import { fmtDigits } from "../utils/digits";
import { DEFAULT_HOME_LAYOUT, moveTile, orderTiles } from "../utils/homeLayout";
import { DEFAULT_PROFILES, withProfile } from "../utils/profiles";
import { assignJuz, newGroupKhatma, portions, shareMessage } from "../utils/groupKhatma";
import { matchRecitation } from "../utils/reciteMatch";
import { yearReview } from "../utils/yearReview";
import { redirectSystemPath } from "../app/+native-intent";
import { ALL_DATA_KEYS } from "../utils/dataKeys";
import withTasbihTile from "../plugins/with-tasbih-tile.cjs";

test("digits", () => {
  assert.equal(fmtDigits(255, false), "255");
  assert.equal(fmtDigits(255, true), "٢٥٥");
});

test("home layout order and hiding", () => {
  const tiles = ["a", "b", "c"].map((id) => ({ id }));
  assert.deepEqual(orderTiles(tiles, DEFAULT_HOME_LAYOUT).map((t) => t.id), ["a", "b", "c"]);
  const l = { ...DEFAULT_HOME_LAYOUT, tileOrder: moveTile(["a", "b", "c"], "c", -1), hiddenTiles: ["a"] };
  assert.deepEqual(orderTiles(tiles, l).map((t) => t.id), ["c", "b"]);
  assert.deepEqual(orderTiles(tiles, l, true).map((t) => t.id), ["a", "c", "b"]);
  assert.deepEqual(moveTile(["a"], "a", 1), ["a"]);
});

test("profiles", () => {
  const p = withProfile(DEFAULT_PROFILES, "  ", true, "k1");
  assert.equal(p.list.length, 2);
  assert.equal(p.list[1].name, "طفل");
  assert.equal(p.active, "main");
  assert.ok(!ALL_DATA_KEYS.includes("al_hifz_profiles"), "profiles list is device-wide");
});

test("group khatma splits 30 juz", () => {
  for (const n of [1, 2, 3, 4, 7, 30, 40]) {
    const owner = assignJuz(n);
    assert.equal(owner.length, 30);
    const counts = new Map<number, number>();
    for (const o of owner) counts.set(o, (counts.get(o) ?? 0) + 1);
    const sizes = [...counts.values()];
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1, `n=${n}`);
    assert.equal(counts.size, Math.min(n, 30));
  }
  const g = newGroupKhatma("", ["أحمد", " ", "مريم"]);
  assert.deepEqual(portions(g).map((p) => p.juz.length), [15, 15]);
  assert.ok(shareMessage(g).includes("الأجزاء 1–15"));
});

test("recitation matching", () => {
  assert.deepEqual(matchRecitation("انا اعطيناك الكوثر")[0], { surah: 108, verse: 1, score: 1 });
  assert.equal(matchRecitation("الله لا اله الا هو الحي القيوم")[0].verse, 255);
  assert.deepEqual(matchRecitation("قل"), []);
});

test("year in review", () => {
  const r = yearReview({
    year: 2026,
    dailyCounts: { "2026-03-01": 4, "2026-03-02": 2, "2026-03-04": 1, "2025-12-31": 9 },
    prayerLog: { "2026-03-01": { fajr: "on_time", dhuhr: "late" } },
    tasbihDaily: { "2026-01-01": 33, "2025-01-01": 100 },
    mastery: { "1:1": 3, "1:2": 1, "1:3": 0 },
    sessions: [{ day: "2026-03-01", errors: 0 }, { day: "2026-05-01", errors: 2 }],
    greatRead: 2, khatmaPages: 10, journeySteps: 3,
  });
  assert.equal(r.reviews, 7);
  assert.equal(r.bestStreak, 2);
  assert.equal(r.bestMonth, 2);
  assert.equal(r.prayers, 2);
  assert.equal(r.prayersOnTime, 1);
  assert.equal(r.tasbih, 33);
  assert.equal(r.memorised, 1);
  assert.equal(r.learning, 1);
  assert.equal(r.flawlessSessions, 1);
  assert.equal(r.activeDays, 4);
});

test("deep links open only the direct screens", () => {
  assert.equal(redirectSystemPath({ path: "alhifz://tasbih", initial: true }), "/tasbih");
  assert.equal(redirectSystemPath({ path: "/kids", initial: false }), "/kids");
  assert.equal(redirectSystemPath({ path: "alhifz://widget/whatever", initial: true }), "/");
});

test("tile plugin generates a TileService", () => {
  assert.equal(typeof withTasbihTile, "function");
  const src = (withTasbihTile as unknown as { kotlin: (p: string, s: string) => string }).kotlin("com.alhifz", "alhifz");
  assert.ok(src.includes("class TasbihTileService : TileService()"));
  assert.ok(src.includes('Uri.parse("alhifz://tasbih")'));
});
