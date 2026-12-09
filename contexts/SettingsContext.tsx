import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, ReactNode } from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { TranslationLang } from "@/utils/quranTexts";
import {
  ThemeColors, ThemeName, DARK_THEMES, ArabicFontName, AccentColorName, LineSpacingName,
  PlaybackRate, RepeatMode,
  THEMES, ARABIC_FONTS, ACCENT_COLORS, LINE_SPACING, DEFAULT_ARABIC_FONT,
  DEFAULT_RECITER_ID,
} from "@/constants/themes";

const SETTINGS_KEY = "al_hifz_settings";

interface SettingsContextValue {
  theme: ThemeName;
  arabicFont: ArabicFontName;
  accentColor: AccentColorName;
  lineSpacing: LineSpacingName;
  hideVerseNumbers: boolean;
  /** Verse numbers in Arabic-Indic digits (٣) instead of Latin (3). */
  arabicDigits: boolean;
  /** Large-text reading: biggest Quran font and airy spacing (previous values restored when off). */
  bigText: boolean;
  setArabicDigits: (v: boolean) => void;
  setBigText: (v: boolean) => void;
  showVerseOfDay: boolean;
  highlightActiveVerse: boolean;
  reciterId: string;
  playbackRate: PlaybackRate;
  repeatMode: RepeatMode;
  showTajweed: boolean;
  continuousPlay: boolean;
  qiraa: "hafs" | "qaloon";
  translationLang: TranslationLang;
  /** The theme actually shown (auto night mode may differ from `theme`). */
  effectiveTheme: ThemeName;
  notifEnabled: boolean;
  notifHour: number;
  notifMinute: number;
  autoNightMode: boolean;
  /** What drives auto night mode: the system's dark mode, or the time of day (19:00–06:00). */
  autoNightSource: "system" | "time";
  setAutoNightSource: (v: "system" | "time") => void;
  setTheme: (t: ThemeName) => void;
  setArabicFont: (f: ArabicFontName) => void;
  setAccentColor: (a: AccentColorName) => void;
  setLineSpacing: (l: LineSpacingName) => void;
  setHideVerseNumbers: (v: boolean) => void;
  setShowVerseOfDay: (v: boolean) => void;
  setHighlightActiveVerse: (v: boolean) => void;
  setReciterId: (id: string) => void;
  setPlaybackRate: (r: PlaybackRate) => void;
  setRepeatMode: (m: RepeatMode) => void;
  setShowTajweed: (v: boolean) => void;
  setContinuousPlay: (v: boolean) => void;
  setQiraa: (q: "hafs" | "qaloon") => void;
  setTranslationLang: (l: TranslationLang) => void;
  setNotifEnabled: (v: boolean) => void;
  setNotifHour: (h: number) => void;
  setNotifMinute: (m: number) => void;
  setAutoNightMode: (v: boolean) => void;
  arabicFontSize: number;
  setArabicFontSize: (s: number) => void;
  colors: ThemeColors;
  arabicFontFamily: string | undefined;
  lineSpacingValue: number;
  reloadFromStorage: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

async function loadSettings() {
  try {
    const stored = await AsyncStorage.getItem(SETTINGS_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
}

const BIG_TEXT_SIZE = 44;

async function saveSettings(patch: object) {
  try {
    const existing = await loadSettings();
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...existing, ...patch }));
  } catch {}
}

const INVALID_FONTS: string[] = ["cairo"];

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeName>("light");
  // Default to a bundled font: device fonts often lack Quranic marks (ۛ ۭ ۢ) and show boxes.
  const [arabicFont, setArabicFontState] = useState<ArabicFontName>(DEFAULT_ARABIC_FONT);
  const [accentColor, setAccentColorState] = useState<AccentColorName>("vert");
  const [lineSpacing, setLineSpacingState] = useState<LineSpacingName>("normal");
  const [hideVerseNumbers, setHideVerseNumbersState] = useState(false);
  const [arabicDigits, setArabicDigitsState] = useState(false);
  const [bigText, setBigTextState] = useState(false);
  const [bigTextPrev, setBigTextPrev] = useState<{ size: number; spacing: LineSpacingName } | null>(null);
  const [showVerseOfDay, setShowVerseOfDayState] = useState(true);
  const [highlightActiveVerse, setHighlightActiveVerseState] = useState(false);
  const [reciterId, setReciterIdState] = useState<string>(DEFAULT_RECITER_ID);
  const [playbackRate, setPlaybackRateState] = useState<PlaybackRate>(1.0);
  const [repeatMode, setRepeatModeState] = useState<RepeatMode>(0);
  const [showTajweed, setShowTajweedState] = useState(false);
  const [continuousPlay, setContinuousPlayState] = useState(false);
  const [qiraa, setQiraaState] = useState<"hafs" | "qaloon">("hafs");
  const [translationLang, setTranslationLangState] = useState<TranslationLang>("none");
  const [notifEnabled, setNotifEnabledState] = useState(false);
  const [notifHour, setNotifHourState] = useState(8);
  const [notifMinute, setNotifMinuteState] = useState(0);
  const [autoNightMode, setAutoNightModeState] = useState(false);
  const [autoNightSource, setAutoNightSourceState] = useState<"system" | "time">("system");
  const [hour, setHour] = useState(() => new Date().getHours());
  const [arabicFontSize, setArabicFontSizeState] = useState(30);

  const systemColorScheme = useColorScheme();

  const applySettings = useCallback((p: Record<string, any>) => {
    if (p.theme) setThemeState(p.theme);
    if (p.arabicFont) {
      const REMOVED_FONTS = ["amiri", "tajawal"];
      const font = (INVALID_FONTS.includes(p.arabicFont) || REMOVED_FONTS.includes(p.arabicFont)) ? DEFAULT_ARABIC_FONT : p.arabicFont;
      setArabicFontState(font as ArabicFontName);
    }
    // Accents from before the redesign (gold, emerald) fall back to the default.
    if (p.accentColor) setAccentColorState(p.accentColor in ACCENT_COLORS ? p.accentColor : "vert");
    if (p.lineSpacing) setLineSpacingState(p.lineSpacing);
    if (p.hideVerseNumbers !== undefined) setHideVerseNumbersState(p.hideVerseNumbers);
    if (p.arabicDigits !== undefined) setArabicDigitsState(p.arabicDigits);
    if (p.bigText !== undefined) setBigTextState(p.bigText);
    if (p.bigTextPrev !== undefined) setBigTextPrev(p.bigTextPrev);
    if (p.showVerseOfDay !== undefined) setShowVerseOfDayState(p.showVerseOfDay);
    if (p.highlightActiveVerse !== undefined) setHighlightActiveVerseState(p.highlightActiveVerse);
    if (p.reciterId) setReciterIdState(p.reciterId);
    else if (p.reciter) setReciterIdState(p.reciter === "alafasy" ? "alafasy" : DEFAULT_RECITER_ID);
    if (p.playbackRate !== undefined) setPlaybackRateState(p.playbackRate);
    if (p.repeatMode !== undefined) setRepeatModeState(p.repeatMode);
    if (p.showTajweed !== undefined) setShowTajweedState(p.showTajweed);
    if (p.continuousPlay !== undefined) setContinuousPlayState(p.continuousPlay);
    if (p.qiraa) setQiraaState(p.qiraa);
    if (p.translationLang) setTranslationLangState(p.translationLang);
    if (p.notifEnabled !== undefined) setNotifEnabledState(p.notifEnabled);
    if (p.notifHour !== undefined) setNotifHourState(p.notifHour);
    if (p.notifMinute !== undefined) setNotifMinuteState(p.notifMinute);
    if (p.autoNightMode !== undefined) setAutoNightModeState(p.autoNightMode);
    if (p.autoNightSource === "system" || p.autoNightSource === "time") setAutoNightSourceState(p.autoNightSource);
    if (p.arabicFontSize !== undefined) setArabicFontSizeState(p.arabicFontSize);
  }, []);

  const reloadFromStorage = useCallback(async () => {
    const p = await loadSettings();
    applySettings(p);
  }, [applySettings]);

  useEffect(() => {
    loadSettings().then(applySettings);
  }, [applySettings]);

  const setTheme = (t: ThemeName) => { setThemeState(t); saveSettings({ theme: t }); };
  const setArabicFont = (f: ArabicFontName) => { setArabicFontState(f); saveSettings({ arabicFont: f }); };
  const setAccentColor = (a: AccentColorName) => { setAccentColorState(a); saveSettings({ accentColor: a }); };
  const setLineSpacing = (l: LineSpacingName) => { setLineSpacingState(l); saveSettings({ lineSpacing: l }); };
  const setHideVerseNumbers = (v: boolean) => { setHideVerseNumbersState(v); saveSettings({ hideVerseNumbers: v }); };
  const setShowVerseOfDay = (v: boolean) => { setShowVerseOfDayState(v); saveSettings({ showVerseOfDay: v }); };
  const setHighlightActiveVerse = (v: boolean) => { setHighlightActiveVerseState(v); saveSettings({ highlightActiveVerse: v }); };
  const setReciterId = (id: string) => { setReciterIdState(id); saveSettings({ reciterId: id }); };
  const setPlaybackRate = (r: PlaybackRate) => { setPlaybackRateState(r); saveSettings({ playbackRate: r }); };
  const setRepeatMode = (m: RepeatMode) => { setRepeatModeState(m); saveSettings({ repeatMode: m }); };
  const setShowTajweed = (v: boolean) => { setShowTajweedState(v); saveSettings({ showTajweed: v }); };
  const setContinuousPlay = (v: boolean) => { setContinuousPlayState(v); saveSettings({ continuousPlay: v }); };
  const setQiraa = (q: "hafs" | "qaloon") => { setQiraaState(q); saveSettings({ qiraa: q }); };
  const setTranslationLang = (l: TranslationLang) => { setTranslationLangState(l); saveSettings({ translationLang: l }); };
  const setNotifEnabled = (v: boolean) => { setNotifEnabledState(v); saveSettings({ notifEnabled: v }); };
  const setNotifHour = (h: number) => { setNotifHourState(h); saveSettings({ notifHour: h }); };
  const setNotifMinute = (m: number) => { setNotifMinuteState(m); saveSettings({ notifMinute: m }); };
  const setAutoNightMode = (v: boolean) => { setAutoNightModeState(v); saveSettings({ autoNightMode: v }); };
  const setAutoNightSource = (v: "system" | "time") => { setAutoNightSourceState(v); saveSettings({ autoNightSource: v }); };

  // Re-check the hour every minute while the time-based night mode is on.
  useEffect(() => {
    if (!autoNightMode || autoNightSource !== "time") return;
    const id = setInterval(() => setHour(new Date().getHours()), 60_000);
    setHour(new Date().getHours());
    return () => clearInterval(id);
  }, [autoNightMode, autoNightSource]);
  const setArabicFontSize = (s: number) => { setArabicFontSizeState(s); saveSettings({ arabicFontSize: s }); };
  const setArabicDigits = (v: boolean) => { setArabicDigitsState(v); saveSettings({ arabicDigits: v }); };
  const setBigText = (v: boolean) => {
    setBigTextState(v);
    if (v) {
      const prev = { size: arabicFontSize, spacing: lineSpacing };
      setBigTextPrev(prev);
      setArabicFontSizeState(BIG_TEXT_SIZE);
      setLineSpacingState("aéré");
      saveSettings({ bigText: true, bigTextPrev: prev, arabicFontSize: BIG_TEXT_SIZE, lineSpacing: "aéré" });
    } else {
      const prev = bigTextPrev ?? { size: 30, spacing: "normal" as LineSpacingName };
      setArabicFontSizeState(prev.size);
      setLineSpacingState(prev.spacing);
      saveSettings({ bigText: false, arabicFontSize: prev.size, lineSpacing: prev.spacing });
    }
  };

  const effectiveTheme = useMemo<ThemeName>(() => {
    if (autoNightMode && autoNightSource === "time") {
      const night = hour >= 19 || hour < 6;
      return night ? (theme === "amoled" ? "amoled" : "dark") : DARK_THEMES.includes(theme) ? "light" : theme;
    }
    if (autoNightMode && systemColorScheme) {
      return systemColorScheme === "dark" ? (theme === "amoled" ? "amoled" : "dark") : "light";
    }
    return theme;
  }, [autoNightMode, autoNightSource, hour, systemColorScheme, theme]);

  const colors = useMemo<ThemeColors>(() => {
    const base = THEMES[effectiveTheme] ?? THEMES.dark;
    const accent = ACCENT_COLORS[accentColor];
    const onDark = DARK_THEMES.includes(effectiveTheme);
    return { ...base, gold: onDark ? accent.light : accent.primary, goldLight: onDark ? accent.primary : accent.light, teal: onDark ? accent.light : accent.primary, tealLight: onDark ? accent.light : accent.primary };
  }, [effectiveTheme, accentColor]);

  const arabicFontFamily = ARABIC_FONTS[arabicFont];
  const lineSpacingValue = LINE_SPACING[lineSpacing];

  const value = useMemo(
    () => ({
      theme, arabicFont, accentColor, lineSpacing,
      hideVerseNumbers, showVerseOfDay, highlightActiveVerse, arabicDigits, bigText, setArabicDigits, setBigText,
      reciterId, playbackRate, repeatMode, showTajweed, continuousPlay, qiraa, translationLang, effectiveTheme,
      notifEnabled, notifHour, notifMinute, autoNightMode, autoNightSource, setAutoNightSource,
      arabicFontSize, setArabicFontSize,
      setTheme, setArabicFont, setAccentColor, setLineSpacing,
      setHideVerseNumbers, setShowVerseOfDay, setHighlightActiveVerse,
      setReciterId, setPlaybackRate, setRepeatMode, setShowTajweed, setContinuousPlay, setQiraa, setTranslationLang,
      setNotifEnabled, setNotifHour, setNotifMinute, setAutoNightMode,
      colors, arabicFontFamily, lineSpacingValue,
      reloadFromStorage,
    }),
    // setBigText reads arabicFontSize, lineSpacing and bigTextPrev, which are listed below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      theme, arabicFont, accentColor, lineSpacing,
      hideVerseNumbers, showVerseOfDay, highlightActiveVerse, arabicDigits, bigText, bigTextPrev,
      reciterId, playbackRate, repeatMode, showTajweed, continuousPlay, qiraa, translationLang, effectiveTheme,
      notifEnabled, notifHour, notifMinute, autoNightMode, autoNightSource,
      arabicFontSize, lineSpacing,
      colors, arabicFontFamily, lineSpacingValue,
      reloadFromStorage,
    ]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}
