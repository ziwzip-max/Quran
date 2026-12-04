import React from "react";
import { FlexWidget, TextWidget } from "react-native-android-widget";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SURAHS } from "@/constants/quranData";
import { getVerseOfDay } from "@/utils/verseOfDay";
import { loadWidgetData } from "@/utils/widgetData";
import { loadPrayerSettings } from "@/utils/prayerSettings";
import { PRAYER_LABEL, computeTimes, formatTime, nextPrayer, placeInfo, type PrayerKey } from "@/utils/prayerTimes";
import { formatHijri, hijriDate } from "@/utils/hijri";

export const WIDGET_NAMES = ["NextPrayer", "VerseOfDay", "ReviewDue", "ContinueReading"] as const;
export type WidgetName = (typeof WIDGET_NAMES)[number];

const INK = "#0F1729";
const PAPER = "#F4F1E8";
const GOLD_DARK = "#4FB3AC";
const GOLD_LIGHT = "#1A625E";

interface Theme {
  bg: `#${string}`;
  text: `#${string}`;
  sub: `#${string}`;
  accent: `#${string}`;
}
const LIGHT: Theme = { bg: PAPER, text: "#1B2A27", sub: "#4A5A57", accent: GOLD_LIGHT };
const DARK: Theme = { bg: INK, text: "#E8ECF2", sub: "#A9B6CF", accent: GOLD_DARK };

function Frame({ t, uri, children }: { t: Theme; uri: string; children: React.ReactNode }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri }}
      style={{ height: "match_parent", width: "match_parent", backgroundColor: t.bg, borderRadius: 18, padding: 12, flexDirection: "column", justifyContent: "center" }}
    >
      {children}
    </FlexWidget>
  );
}

function Txt({ text, size, color, bold, align = "right", lines }: { text: string; size: number; color: `#${string}`; bold?: boolean; align?: "left" | "right" | "center"; lines?: number }) {
  return (
    <TextWidget
      text={text}
      maxLines={lines}
      truncate="END"
      style={{ fontSize: size, color, fontWeight: bold ? "bold" : "normal", textAlign: align, width: "match_parent" }}
    />
  );
}

async function prayerView(t: Theme) {
  const settings = await loadPrayerSettings();
  const place = placeInfo(settings.place);
  const now = new Date();
  const next = nextPrayer(place.lat, place.lon, now);
  const times = computeTimes(place.lat, place.lon, now);
  const keys: PrayerKey[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  return (
    <Frame t={t} uri="alhifz://prayer">
      <Txt text={`${PRAYER_LABEL[next.key]} ${formatTime(next.time)}`} size={26} color={t.accent} bold />
      <Txt text={`${place.name} • ${formatHijri(hijriDate(now, settings.hijriOffset))}`} size={12} color={t.sub} />
      <FlexWidget style={{ flexDirection: "row", justifyContent: "space-between", width: "match_parent", marginTop: 8 }}>
        {keys.map((k) => (
          <FlexWidget key={k} style={{ flexDirection: "column", alignItems: "center" }}>
            <Txt text={PRAYER_LABEL[k]} size={11} color={k === next.key ? t.accent : t.sub} bold={k === next.key} align="center" />
            <Txt text={formatTime(times[k])} size={12} color={k === next.key ? t.accent : t.text} bold={k === next.key} align="center" />
          </FlexWidget>
        ))}
      </FlexWidget>
    </Frame>
  );
}

function verseView(t: Theme) {
  const { surahNumber, verseNumber } = getVerseOfDay();
  const surah = SURAHS[surahNumber - 1];
  const text = surah.verses[verseNumber - 1].text;
  return (
    <Frame t={t} uri={`alhifz://surah/${surahNumber}?verse=${verseNumber}`}>
      <Txt text="آية اليوم" size={11} color={t.accent} bold />
      <Txt text={text} size={18} color={t.text} lines={4} />
      <Txt text={`${surah.nameArabic} • ${verseNumber}`} size={12} color={t.sub} />
    </Frame>
  );
}

async function reviewView(t: Theme) {
  const { dueCount } = await loadWidgetData();
  return (
    <Frame t={t} uri="alhifz://review">
      <Txt text="المراجعة اليومية" size={12} color={t.accent} bold align="center" />
      <Txt text={String(dueCount)} size={40} color={t.text} bold align="center" />
      <Txt text={dueCount === 0 ? "لا شيء للمراجعة اليوم" : dueCount === 1 ? "كتلة للمراجعة" : "كتل للمراجعة"} size={13} color={t.sub} align="center" />
    </Frame>
  );
}

async function continueView(t: Theme) {
  let surahLine = "ابدأ القراءة";
  let uri = "alhifz://";
  let pageLine = "";
  try {
    const last = JSON.parse((await AsyncStorage.getItem("al_hifz_last_surah")) ?? "null");
    if (last?.surahNumber) {
      surahLine = `${last.surahName ?? SURAHS[last.surahNumber - 1].nameArabic}`;
      uri = `alhifz://surah/${last.surahNumber}`;
      if (typeof last.progress === "number") pageLine = `${Math.round(last.progress)}%`;
    }
  } catch {}
  let mushafPage = 0;
  try {
    const pos = JSON.parse((await AsyncStorage.getItem("al_hifz_mushaf_page")) ?? "null");
    if (typeof pos?.spread === "number") mushafPage = pos.spread * 2 + 1;
  } catch {}
  return (
    <Frame t={t} uri={uri}>
      <Txt text="تابع القراءة" size={12} color={t.accent} bold />
      <Txt text={surahLine} size={22} color={t.text} bold />
      {pageLine ? <Txt text={`التقدم ${pageLine}`} size={12} color={t.sub} /> : <Txt text="" size={4} color={t.sub} />}
      {mushafPage > 0 ? <Txt text={`المصحف: صفحة ${mushafPage}`} size={12} color={t.sub} /> : <Txt text="" size={4} color={t.sub} />}
    </Frame>
  );
}

/** Draws a widget in the light and dark variants. */
export async function renderWidget(name: string) {
  const make = async (t: Theme) => {
    switch (name) {
      case "NextPrayer": return prayerView(t);
      case "VerseOfDay": return verseView(t);
      case "ReviewDue": return reviewView(t);
      default: return continueView(t);
    }
  };
  return { light: await make(LIGHT), dark: await make(DARK) };
}
