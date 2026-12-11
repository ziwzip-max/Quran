"use no memo";
// Home-screen widgets (Android). IMPORTANT: this file must not be touched by the React Compiler:
// the widget library calls these functions outside React, and compiled components call a hook
// (useMemoCache), which made every widget fail to draw. Hence the directive above, and plain
// lower-case helper functions instead of components.
import React from "react";
import { FlexWidget, TextWidget } from "react-native-android-widget";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SURAHS } from "@/constants/quranData";
import { getVerseOfDay } from "@/utils/verseOfDay";
import { loadWidgetData } from "@/utils/widgetData";
import { loadPrayerSettings } from "@/utils/prayerSettings";
import { PRAYER_LABEL, computeTimes, formatTime, nextPrayer, placeInfo, type PrayerKey } from "@/utils/prayerTimes";
import { formatHijri, hijriDate } from "@/utils/hijri";
import { DEFAULT_GOAL, GOAL_KEY, dayKey } from "@/utils/goals";
import { KHATMA_KEY, dayRange, planDay, type Khatma } from "@/utils/khatma";
import { tunisWeekday } from "@/utils/prayerTimes";
import {
  DEFAULT_PV_STATE, PRAYER_VERSES_KEY, PV_NEXT, passageLabel, passageText, pickSuggestion, pvAfterClick, suggestionsFor,
  type PvPrayer, type PvState,
} from "@/utils/prayerVerses";

export const WIDGET_NAMES = ["NextPrayer", "VerseOfDay", "ReviewDue", "ContinueReading", "PrayerVerses"] as const;
export type WidgetName = (typeof WIDGET_NAMES)[number];

/** Click action that redraws the widget instead of opening the app. */
export const REFRESH = "REFRESH";

type Hex = `#${string}`;
interface Theme { bg: Hex; card: Hex; text: Hex; sub: Hex; accent: Hex; onAccent: Hex }
const LIGHT: Theme = { bg: "#F4F1E8", card: "#E7E1D0", text: "#1B2A27", sub: "#4A5A57", accent: "#1A625E", onAccent: "#FFFFFF" };
const DARK: Theme = { bg: "#0F1729", card: "#1F2B4A", text: "#E8ECF2", sub: "#A9B6CF", accent: "#4FB3AC", onAccent: "#0F1729" };

const UI = "IBMPlexSansArabic_400Regular";
const UI_BOLD = "IBMPlexSansArabic_700Bold";
const QURAN = "NotoNaskhArabic_400Regular";

type Size = { w: number; h: number };
type SizeInfo = { width?: number; height?: number };
const sizeOf = (info?: SizeInfo): Size => ({ w: info?.width ?? 250, h: info?.height ?? 110 });

function txt(text: string, size: number, color: Hex, opts: { bold?: boolean; align?: "left" | "right" | "center"; lines?: number; font?: string; click?: string; uri?: string } = {}) {
  return (
    <TextWidget
      text={text}
      maxLines={opts.lines ?? 1}
      truncate="END"
      {...(opts.click ? { clickAction: opts.click } : opts.uri ? { clickAction: "OPEN_URI", clickActionData: { uri: opts.uri } } : {})}
      style={{ fontSize: size, color, fontFamily: opts.font ?? (opts.bold ? UI_BOLD : UI), textAlign: opts.align ?? "right" }}
    />
  );
}

function frame(t: Theme, uri: string, children: React.JSX.Element[]) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri }}
      style={{ height: "match_parent", width: "match_parent", backgroundColor: t.bg, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, flexDirection: "column", justifyContent: "space-between" }}
    >
      {children}
    </FlexWidget>
  );
}

/** Header line: title on the right, small refresh button on the left. */
function header(t: Theme, title: string, sub?: string) {
  return (
    <FlexWidget style={{ width: "match_parent", flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      {txt("↻", 15, t.sub, { click: REFRESH, align: "left" })}
      <FlexWidget style={{ flexDirection: "column", alignItems: "flex-end" }}>
        {txt(title, 12, t.accent, { bold: true })}
        {sub ? txt(sub, 10, t.sub) : txt("", 1, t.sub)}
      </FlexWidget>
    </FlexWidget>
  );
}

function bar(t: Theme, pct: number) {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <FlexWidget style={{ width: "match_parent", height: 6, borderRadius: 3, backgroundColor: t.card, flexDirection: "row" }}>
      <FlexWidget style={{ flex: 100 - p, height: 6 }} />
      <FlexWidget style={{ flex: p || 0.001, height: 6, borderRadius: 3, backgroundColor: t.accent }} />
    </FlexWidget>
  );
}

async function prayerView(t: Theme, s: Size) {
  const settings = await loadPrayerSettings();
  const place = placeInfo(settings.place);
  const now = new Date();
  const next = nextPrayer(place.lat, place.lon, now);
  const times = computeTimes(place.lat, place.lon, now);
  const keys: PrayerKey[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  const compact = s.h < 100;
  const children = [
    header(t, place.name, formatHijri(hijriDate(now, settings.hijriOffset))),
    <FlexWidget key="next" style={{ width: "match_parent", flexDirection: "row", alignItems: "center", justifyContent: "flex-end" }}>
      {txt(formatTime(next.time), compact ? 22 : 28, t.text, { bold: true })}
      {txt(`  ${PRAYER_LABEL[next.key]}`, compact ? 16 : 20, t.accent, { bold: true })}
    </FlexWidget>,
  ];
  if (!compact) {
    children.push(
      // Launchers lay widgets out left to right: list Isha first so Fajr ends up on the right.
      <FlexWidget key="row" style={{ width: "match_parent", flexDirection: "row" }}>
        {[...keys].reverse().map((k) => {
          const on = k === next.key;
          return (
            <FlexWidget key={k} style={{ flex: 1, flexDirection: "column", alignItems: "center", paddingVertical: 3, borderRadius: 10, backgroundColor: on ? t.accent : t.bg }}>
              {txt(PRAYER_LABEL[k], 10, on ? t.onAccent : t.sub, { align: "center", bold: on })}
              {txt(formatTime(times[k]), 12, on ? t.onAccent : t.text, { align: "center", bold: true })}
            </FlexWidget>
          );
        })}
      </FlexWidget>,
    );
  }
  return frame(t, "alhifz://prayer", children);
}

function verseView(t: Theme, s: Size) {
  const { surahNumber, verseNumber } = getVerseOfDay();
  const surah = SURAHS[surahNumber - 1];
  const text = surah.verses[verseNumber - 1].text;
  const lines = Math.max(1, Math.floor((s.h - 52) / 26));
  return frame(t, `alhifz://surah/${surahNumber}?verse=${verseNumber}`, [
    header(t, "آية اليوم"),
    txt(text, 17, t.text, { lines, font: QURAN }),
    txt(`${surah.nameArabic} • ${verseNumber}`, 11, t.sub),
  ]);
}

async function reviewView(t: Theme) {
  const { dueCount } = await loadWidgetData();
  let today = 0;
  let goal = DEFAULT_GOAL;
  try {
    const [[, c], [, g]] = await AsyncStorage.multiGet(["al_hifz_daily_counts", GOAL_KEY]);
    today = (c ? JSON.parse(c) : {})[dayKey(Date.now())] ?? 0;
    if (g && Number(g) > 0) goal = Number(g);
  } catch {}
  return frame(t, dueCount > 0 ? "alhifz://review" : "alhifz://bookmarks", [
    header(t, "المراجعة"),
    txt(String(dueCount), 34, dueCount > 0 ? t.accent : t.text, { bold: true, align: "center" }),
    txt(dueCount === 0 ? "لا شيء مستحق اليوم" : dueCount === 1 ? "كتلة تنتظر المراجعة" : "كتل تنتظر المراجعة", 11, t.sub, { align: "center" }),
    txt(`اليوم ${today} / ${goal} آية`, 11, t.sub, { align: "center" }),
    bar(t, (today / goal) * 100),
  ]);
}

async function continueView(t: Theme) {
  let title = "ابدأ القراءة";
  let uri = "alhifz://";
  let pct = 0;
  try {
    const last = JSON.parse((await AsyncStorage.getItem("al_hifz_last_surah")) ?? "null");
    if (last?.surahNumber && SURAHS[last.surahNumber - 1]) {
      title = SURAHS[last.surahNumber - 1].nameArabic;
      uri = `alhifz://surah/${last.surahNumber}`;
      if (typeof last.progress === "number") pct = last.progress;
    }
  } catch {}
  let khatmaLine = "";
  try {
    const k: Khatma | null = JSON.parse((await AsyncStorage.getItem(KHATMA_KEY)) ?? "null");
    if (k) {
      const [from, to] = dayRange(k.days, planDay(k));
      khatmaLine = k.donePage >= to ? "الختمة: ورد اليوم مكتمل" : `الختمة: الصفحات ${from}–${to}`;
    }
  } catch {}
  let mushafPage = 0;
  try {
    const pos = JSON.parse((await AsyncStorage.getItem("al_hifz_mushaf_page")) ?? "null");
    if (typeof pos?.spread === "number") mushafPage = pos.spread * 2 + 1;
  } catch {}
  return frame(t, uri, [
    header(t, "تابع القراءة", mushafPage > 0 ? `المصحف: صفحة ${mushafPage}` : undefined),
    txt(title, 20, t.text, { bold: true }),
    txt(khatmaLine || `التقدم ${Math.round(pct)}%`, 11, t.sub),
    bar(t, pct),
  ]);
}

const PV_TITLE: Record<PvPrayer, string> = { fajr: "الفجر", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء" };
const ORDINAL = ["الأولى", "الثانية", "الثالثة"];

/** The prayer the widget suggests for: the next one (after sunrise, Dhuhr). */
async function upcomingPrayer(now: Date): Promise<{ prayer: PvPrayer; friday: boolean }> {
  const settings = await loadPrayerSettings();
  const place = placeInfo(settings.place);
  const next = nextPrayer(place.lat, place.lon, now);
  const prayer = (next.key === "sunrise" ? "dhuhr" : next.key) as PvPrayer;
  return { prayer, friday: tunisWeekday(next.time) === 5 };
}

/** Reads the widget's state and applies a button press, if any. Exported for the task handler. */
export async function updatePrayerVersesState(action?: string): Promise<PvState> {
  const { prayer } = await upcomingPrayer(new Date());
  let st: PvState = DEFAULT_PV_STATE;
  try { st = { ...DEFAULT_PV_STATE, ...JSON.parse((await AsyncStorage.getItem(PRAYER_VERSES_KEY)) ?? "{}") }; } catch {}
  const next = pvAfterClick(st, action, prayer);
  await AsyncStorage.setItem(PRAYER_VERSES_KEY, JSON.stringify(next));
  return next;
}

/**
 * "اقترح آيات الصلاة": memorised verses only, with the "next" button in the header so it is
 * always visible. The verses' text fills the height the user drags the widget to: at least one
 * line per rak'a, and a heading per rak'a once there is room for two lines of text under it.
 */
async function prayerVersesView(t: Theme, s: Size) {
  const now = new Date();
  const { prayer, friday } = await upcomingPrayer(now);
  let st: PvState = DEFAULT_PV_STATE;
  try { st = { ...DEFAULT_PV_STATE, ...JSON.parse((await AsyncStorage.getItem(PRAYER_VERSES_KEY)) ?? "{}") }; } catch {}
  if (st.prayer !== prayer) st = { ...st, index: 0, prayer };
  let mastery: Record<string, number> = {};
  try { mastery = JSON.parse((await AsyncStorage.getItem("al_hifz_mastery")) ?? "{}"); } catch {}
  const list = suggestionsFor(prayer, friday, mastery);
  const uriOf = (p: { surah: number; from: number }) => `alhifz://surah/${p.surah}?verse=${p.from}`;
  const title = `آيات لصلاة ${friday && prayer === "dhuhr" ? "الجمعة" : PV_TITLE[prayer]}`;
  const PAD = 8;

  const body = (uri: string, children: React.JSX.Element[]) => (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri }}
      style={{ height: "match_parent", width: "match_parent", backgroundColor: t.bg, borderRadius: 20, paddingHorizontal: 12, paddingVertical: PAD, flexDirection: "column", justifyContent: "flex-start" }}
    >
      {children}
    </FlexWidget>
  );

  // Header, left to right: the button, the counter, the title (on the right, as Arabic reads).
  const head = (count?: string) => (
    <FlexWidget key="head" style={{ width: "match_parent", height: 28, flexDirection: "row", alignItems: "center" }}>
      {list.length > 1 ? (
        <FlexWidget clickAction={PV_NEXT} style={{ borderRadius: 14, paddingHorizontal: s.w < 220 ? 10 : 12, paddingVertical: 4, backgroundColor: t.accent, alignItems: "center" }}>
          {txt(s.w < 220 ? "↻" : "اقتراح آخر ↻", 11, t.onAccent, { align: "center", bold: true, click: PV_NEXT })}
        </FlexWidget>
      ) : <FlexWidget style={{ width: 1, height: 1 }} />}
      {count && s.w >= 260 ? <FlexWidget style={{ paddingHorizontal: 8 }}>{txt(count, 10, t.sub, { align: "left" })}</FlexWidget> : <FlexWidget style={{ width: 1, height: 1 }} />}
      <FlexWidget style={{ flex: 1, alignItems: "flex-end" }}>{txt(title, 12, t.accent, { bold: true })}</FlexWidget>
    </FlexWidget>
  );

  if (!list.length) {
    return body("alhifz://", [
      head(),
      txt("لا توجد آيات محفوظة بعد.", 13, t.text, { bold: true }),
      txt("علّم الآيات التي تحفظها في التطبيق (مستوى «جيد» فما فوق) لتظهر هنا.", 11, t.sub, { lines: 3 }),
    ]);
  }

  const sug = pickSuggestion(list, st.index);
  const n = sug.rakat.length;
  const fs = s.w >= 300 ? 16 : 15;
  const L = Math.ceil(fs * 1.75); // one line of Naskh text, in dp
  const per = (s.h - 2 * PAD - 28) / n; // height for each rak'a
  const labelled = Math.floor((per - 4 - 8 - 18) / L);
  const reason = sug.source ? `${sug.reason} · ${sug.source}` : "";

  if (labelled >= 2) {
    return body(uriOf(sug.rakat[0]), [
      head(`${(st.index % list.length) + 1}/${list.length}`),
      ...sug.rakat.map((p, i) => (
        <FlexWidget key={`r${i}`} clickAction="OPEN_URI" clickActionData={{ uri: uriOf(p) }} style={{ width: "match_parent", flexDirection: "column", backgroundColor: t.card, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, marginTop: 4 }}>
          {txt(i === 0 && reason && labelled >= 3 ? `الركعة ${ORDINAL[i]}: ${passageLabel(p)} — ${reason}` : `الركعة ${ORDINAL[i]}: ${passageLabel(p)}`, 11, t.accent, { bold: true, uri: uriOf(p) })}
          {txt(passageText(p), fs, t.text, { lines: labelled, font: QURAN, uri: uriOf(p) })}
        </FlexWidget>
      )),
    ]);
  }

  // Small: the surah and verses inline, then the start of the text, as many lines as fit (at least one).
  const lines = Math.max(1, Math.floor((per - 3 - 4) / L));
  return body(uriOf(sug.rakat[0]), [
    head(`${(st.index % list.length) + 1}/${list.length}`),
    ...sug.rakat.map((p, i) => (
      <FlexWidget key={`r${i}`} clickAction="OPEN_URI" clickActionData={{ uri: uriOf(p) }} style={{ width: "match_parent", backgroundColor: t.card, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, marginTop: 3 }}>
        {txt(`${passageLabel(p)}: ${passageText(p)}`, fs - 1, t.text, { lines, font: QURAN, uri: uriOf(p) })}
      </FlexWidget>
    )),
  ]);
}

function errorView(t: Theme, message: string) {
  return frame(t, "alhifz://", [
    txt("الحفظ", 13, t.accent, { bold: true }),
    txt("تعذّر عرض الأداة. اضغط لفتح التطبيق.", 12, t.text, { lines: 2 }),
    txt(message.slice(0, 80), 9, t.sub, { lines: 2, align: "left" }),
  ]);
}

/** Draws a widget, in the light and dark variants. Never throws: an error draws a fallback. */
export async function renderWidget(name: string, info?: SizeInfo) {
  const s = sizeOf(info);
  const make = async (t: Theme): Promise<React.JSX.Element> => {
    try {
      switch (name) {
        case "NextPrayer": return await prayerView(t, s);
        case "VerseOfDay": return verseView(t, s);
        case "ReviewDue": return await reviewView(t);
        case "PrayerVerses": return await prayerVersesView(t, s);
        default: return await continueView(t);
      }
    } catch (e) {
      return errorView(t, String((e as Error)?.message ?? e));
    }
  };
  return { light: await make(LIGHT), dark: await make(DARK) };
}
