import React, { useState, useMemo, useCallback, useRef } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Pressable,
  TextInput,
  Platform,
  ScrollView,
  Animated,
  Modal,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSurface } from "@/utils/useSurface";
import { SURAH_NAME_FONT } from "@/constants/themes";
import { dueBlocks } from "@/utils/srs";
import { loadReviews } from "@/utils/reviews";
import { NextPrayerCard } from "@/components/NextPrayerCard";
import { HomeDiscover } from "@/components/HomeDiscover";
import { highlightWords, searchVerses, textMatches } from "@/utils/arabicSearch";
import { searchByRoot, searchFuzzy, suggestWords } from "@/utils/wordSearch";
import { parseRef, type Ref } from "@/utils/searchRef";
import { juzOf, pageOf } from "@/utils/pages";
import { downloadEdition, kindForLang, searchEdition, type EditionKind } from "@/utils/editionSearch";
import { saveWidgetData } from "@/utils/widgetData";
import { refreshWidgets } from "@/utils/widgetRefresh";
import { useAudio } from "@/contexts/AudioContext";
import { surahsInJuz } from "@/utils/quranIndex";
import { useIsWide, useTopPadding } from "@/utils/layout";
import { openRandomSurah } from "@/utils/navigation";
import { useSettingsSheet } from "@/contexts/SettingsSheetContext";
import { useSettings } from "@/contexts/SettingsContext";
import { useBookmarks } from "@/contexts/BookmarksContext";
import { useMastery } from "@/contexts/MasteryContext";
import { SURAHS, Surah } from "@/constants/quranData";
import { SURAH_TYPE } from "@/constants/quranMeta";
import { getVerseOfDay } from "@/utils/verseOfDay";
import { BUILT_IN_DUAS, Dua } from "@/constants/duaaData";
import { countAyat } from "@/utils/arabicPlural";

function hasVoice(): boolean {
  const w = globalThis as unknown as { webkitSpeechRecognition?: unknown; SpeechRecognition?: unknown };
  return !!(w.SpeechRecognition || w.webkitSpeechRecognition);
}

/** Dictation through the browser's speech recognition (web). On Android, use the keyboard's microphone. */
function startVoice(onText: (t: string) => void) {
  const w = globalThis as unknown as { webkitSpeechRecognition?: new () => any; SpeechRecognition?: new () => any };
  const Rec = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Rec) return;
  const rec = new Rec();
  rec.lang = "ar-SA";
  rec.interimResults = false;
  rec.onresult = (e: any) => onText(String(e.results?.[0]?.[0]?.transcript ?? ""));
  rec.start();
}

export const HISTORY_KEY = "al_hifz_history";
const LAST_SURAH_KEY = "al_hifz_last_surah";
const PINS_KEY = "al_hifz_pins";
const SEARCH_HISTORY_KEY = "al_hifz_search_history";
const MAX_SEARCH_HISTORY = 5;
const RESULTS_PAGE = 30;

type SearchMode = "surahs" | "verse";

interface VerseResult {
  surahNumber: number;
  surahNameArabic: string;
  verseNumber: number;
  verseText: string | null;
  /** Matching translation/tafsir text, for searches inside those. */
  note?: string;
}

type SearchScope = "quran" | "root" | "translation" | "tafsir";
const SCOPES: { key: SearchScope; label: string }[] = [
  { key: "quran", label: "القرآن" },
  { key: "root", label: "بالجذر" },
  { key: "translation", label: "الترجمة" },
  { key: "tafsir", label: "التفسير" },
];

interface LastSurahData {
  surahNumber: number;
  surahName: string;
  progress: number;
}




function ContinueReadingCard({ data, colors }: { data: LastSurahData; colors: ReturnType<typeof useSettings>["colors"] }) {
  const paper = useSurface();
  return (
    <View style={[styles.continueCard, paper.rule()]}>
      <View style={styles.continueHeader}>
        <View style={[styles.continueBadge, { backgroundColor: colors.gold + "20" }]}>
          <Text style={[styles.continueBadgeText, { color: colors.gold }]}>تابِع من حيث توقفت</Text>
        </View>
        <Text style={[styles.continueSurahName, { color: colors.textPrimary }]}>{data.surahName}</Text>
      </View>
      <View style={styles.continueBody}>
        <View style={styles.progressContainer}>
          <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
            <View style={[styles.progressFill, { width: `${data.progress * 100}%`, backgroundColor: colors.gold }]} />
          </View>
          <Text style={[styles.progressText, { color: colors.textMuted }]}>{Math.round(data.progress * 100)}%</Text>
        </View>
        <Pressable
          style={[styles.continueBtn, { backgroundColor: colors.gold }]}
          onPress={() => router.push({ pathname: "/surah/[id]", params: { id: String(data.surahNumber) } })}
        >
          <Text style={[styles.continueBtnText, { color: colors.bgDark }]}>متابعة القراءة</Text>
          <Ionicons name="arrow-back" size={16} color={colors.bgDark} />
        </Pressable>
      </View>
    </View>
  );
}

function DailyDuaWidget({ dua, colors, onOpen }: { dua: Dua; colors: ReturnType<typeof useSettings>["colors"]; onOpen: () => void }) {
  const paper = useSurface();
  return (
    <Pressable
      onPress={onOpen}
      style={[styles.duaWidget, paper.rule()]}
    >
      <View style={styles.duaHeader}>
        <View style={[styles.duaBadge, { backgroundColor: colors.teal + "15" }]}>
          <Text style={[styles.duaBadgeText, { color: colors.tealLight }]}>{dua.category}</Text>
        </View>
        <Text style={[styles.duaTitle, { color: colors.textPrimary }]}>{dua.title}</Text>
      </View>
      <Text numberOfLines={2} style={[styles.duaText, { color: colors.textSecondary }]}>
        {dua.arabic}
      </Text>
      <View style={styles.duaFooter}>
        <Text style={[styles.duaTapHint, { color: colors.tealLight }]}>عرض الدعاء كاملاً</Text>
        <Ionicons name="chevron-back" size={14} color={colors.tealLight} />
      </View>
    </Pressable>
  );
}

function VerseOfDayWidget({
  surahNumber, verseNumber, colors, arabicFont, onDismiss, onNext,
}: {
  surahNumber: number; verseNumber: number;
  colors: ReturnType<typeof useSettings>["colors"]; arabicFont: string | undefined;
  onDismiss: () => void; onNext: () => void;
}) {
  const surah = SURAHS.find((s) => s.number === surahNumber);
  const verse = surah?.verses.find((v) => v.number === verseNumber);
  const { isBookmarked, toggleBookmark } = useBookmarks();
  if (!surah || !verse) return null;
  const bookmarked = isBookmarked(surahNumber, verseNumber);
  const ink = colors.bgDark;
  const open = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: "/surah/[id]", params: { id: String(surahNumber), verse: String(verseNumber) } });
  };

  return (
    <View style={[styles.vodWidget, { backgroundColor: colors.gold }]}>
      <View style={styles.vodTop}>
        <Text style={[styles.vodBadgeText, { color: ink }]}>آية اليوم</Text>
        <View style={styles.vodRef}>
          <Text style={[styles.vodRefText, { color: ink }]}>
            {surah.nameArabic.replace(/^سُورَةُ\s*/u, "")} {verseNumber}
          </Text>
          <Pressable onPress={() => { toggleBookmark(surahNumber, verseNumber); }} hitSlop={12} accessibilityRole="button" accessibilityLabel="تثبيت">
            <Ionicons name={bookmarked ? "bookmark" : "bookmark-outline"} size={18} color={ink} />
          </Pressable>
          <Pressable onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onDismiss(); }} hitSlop={12} accessibilityRole="button" accessibilityLabel="إخفاء">
            <Ionicons name="close-circle-outline" size={18} color={ink} />
          </Pressable>
        </View>
      </View>
      <Pressable onPress={open} accessibilityRole="button" accessibilityLabel="افتح الآية في السورة">
        <Text
          numberOfLines={5}
          style={[styles.vodText, { color: ink }, arabicFont ? { fontFamily: arabicFont } : {}]}
        >
          {verse.text}
        </Text>
      </Pressable>
      <View style={styles.vodActions}>
        <Pressable onPress={open} accessibilityRole="button" style={[styles.vodBtn, { borderColor: ink + "66" }]}>
          <Text style={[styles.vodBtnText, { color: ink }]}>افتح في السورة</Text>
        </Pressable>
        <Pressable onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onNext(); }} accessibilityRole="button" style={[styles.vodBtn, { borderColor: ink + "66" }]}>
          <Text style={[styles.vodBtnText, { color: ink }]}>آية أخرى</Text>
        </Pressable>
      </View>
    </View>
  );
}

function HistoryChip({ surahNumber, colors, onPress }: {
  surahNumber: number;
  colors: ReturnType<typeof useSettings>["colors"];
  onPress: () => void;
}) {
  const paper = useSurface();
  const surah = SURAHS.find((s) => s.number === surahNumber);
  if (!surah) return null;
  return (
    <Pressable
      onPress={onPress}
      style={[styles.historyChip, paper.surface("soft")]}
    >
      <Text style={[styles.historyChipArabic, { color: colors.textPrimary }]}>{surah.nameArabic}</Text>
      <Text style={[styles.historyChipNum, { color: colors.textMuted }]}>{surah.number}</Text>
    </Pressable>
  );
}

function PinChip({ surahNumber, colors, onUnpin }: {
  surahNumber: number;
  colors: ReturnType<typeof useSettings>["colors"];
  onUnpin: () => void;
}) {
  const surah = SURAHS.find((s) => s.number === surahNumber);
  if (!surah) return null;
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/surah/[id]", params: { id: String(surahNumber) } })}
      style={[styles.pinChip, { backgroundColor: colors.gold + "18", borderColor: colors.gold + "50" }]}
    >
      <Text style={[styles.pinChipText, { color: colors.gold }]}>{surah.nameArabic}</Text>
      <Pressable onPress={(e) => { e.stopPropagation(); onUnpin(); }} hitSlop={10}>
        <Ionicons name="close-circle" size={15} color={colors.gold + "90"} />
      </Pressable>
    </Pressable>
  );
}

function SurahCard({ surah, onPress, onLongPress, isPinned, colors }: {
  surah: Surah; onPress: () => void; onLongPress: () => void;
  isPinned: boolean;
  colors: ReturnType<typeof useSettings>["colors"];
}) {
  const revType = SURAH_TYPE[surah.number];
  const scale = useRef(new Animated.Value(1)).current;

  const handleLongPress = () => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.96, duration: 80, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 80, useNativeDriver: true }),
    ]).start();
    onLongPress();
  };

  return (
    <Pressable
      onPress={onPress}
      onLongPress={handleLongPress}
      delayLongPress={400}
      style={({ pressed }) => [
        styles.card,
        { borderBottomColor: colors.border },
        isPinned && { backgroundColor: colors.gold + "14", borderRightColor: colors.gold, borderRightWidth: 3 },
        pressed && { backgroundColor: colors.bgSurface },
      ]}
    >
      <Animated.View style={[styles.cardInner, { transform: [{ scale }] }]}>
        <Text style={[styles.numberText, { color: colors.rubric }]}>{surah.number}</Text>
        <Text style={[styles.arabicName, { color: colors.textPrimary }]}>{surah.nameArabic}</Text>
        <Text style={[styles.verseCount, { color: colors.textMuted }]}>
          {`${revType === "mecquoise" ? "مكية" : "مدنية"}، ${countAyat(surah.versesCount)}`}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

function VerseResultCard({ result, colors, arabicFont, query }: { result: VerseResult; colors: ReturnType<typeof useSettings>["colors"]; arabicFont?: string; query: string }) {
  const { play } = useAudio();
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/surah/[id]", params: { id: String(result.surahNumber), verse: String(result.verseNumber) } })}
      style={({ pressed }) => [styles.verseCard, { backgroundColor: colors.bgCard, borderColor: colors.gold + "40" }, pressed && { opacity: 0.75 }]}
    >
      <View style={styles.verseCardTop}>
        <View style={[styles.verseRefBadge, { backgroundColor: colors.gold + "20", borderColor: colors.gold + "40" }]}>
          <Text style={[styles.verseRefText, { color: colors.gold }]}>{result.surahNumber}:{result.verseNumber}</Text>
        </View>
        <Text style={[styles.verseCardName, { color: colors.textPrimary }]}>{result.surahNameArabic}</Text>
        <Text style={[styles.verseCardPage, { color: colors.textMuted }]}>ص {pageOf(result.surahNumber, result.verseNumber)}</Text>
        <Pressable
          onPress={(e) => { e.stopPropagation(); play(result.surahNumber, result.verseNumber).catch(() => {}); }}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="استماع"
          style={styles.verseCardPlay}
        >
          <Ionicons name="play-circle-outline" size={22} color={colors.gold} />
        </Pressable>
      </View>
      {result.verseText
        ? (
          <Text style={[styles.verseCardText, { color: colors.textPrimary, fontFamily: arabicFont }]}>
            {query
              ? highlightWords(result.verseText, query).map((w, i) =>
                  w.hit ? <Text key={i} style={{ backgroundColor: colors.gold + "33", color: colors.textPrimary }}>{w.text}</Text> : w.text,
                )
              : result.verseText}
          </Text>
        )
        : <Text style={[styles.verseCardMissing, { color: colors.textSecondary }]}>الآية {result.verseNumber}</Text>
      }
      {result.note ? (
        <Text style={[styles.verseCardNote, { color: colors.textSecondary }]} numberOfLines={4}>{result.note}</Text>
      ) : null}
      <View style={styles.verseCardNav}>
        <Ionicons name="arrow-back-outline" size={13} color={colors.gold} />
        <Text style={[styles.verseCardNavText, { color: colors.gold }]}>اقرأ في السورة</Text>
      </View>
    </Pressable>
  );
}

export default function QuranScreen() {
  const paper = useSurface();
  const { colors, arabicFontFamily, showVerseOfDay, translationLang } = useSettings();
  const { masteryMap } = useMastery();
  const { blocks } = useBookmarks();
  const [search, setSearch] = useState("");
  const [history, setHistory] = useState<number[]>([]);
  const [pins, setPins] = useState<number[]>([]);
  const [dueCount, setDueCount] = useState(0);
  const [reviewBannerDismissed, setReviewBannerDismissed] = useState(false);
  const [vodDismissed, setVodDismissed] = useState(false);
  const [lastSurah, setLastSurah] = useState<LastSurahData | null>(null);
  const [selectedDua, setSelectedDua] = useState<Dua | null>(null);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const [juzFilter, setJuzFilter] = useState<number | null>(null);
  const [revelationFilter, setRevelationFilter] = useState<"all" | "mecquoise" | "médinoise">("all");
  const [juzPickerOpen, setJuzPickerOpen] = useState(false);
  const [visibleResults, setVisibleResults] = useState(RESULTS_PAGE);
  const [scope, setScope] = useState<SearchScope>("quran");
  const [surahFilter, setSurahFilter] = useState<number | null>(null);
  const [onlyMine, setOnlyMine] = useState(false);
  const [surahPickerOpen, setSurahPickerOpen] = useState(false);
  const [edition, setEdition] = useState<{ status: "idle" | "loading" | "missing" | "downloading" | "error" | "ready"; hits: VerseResult[] }>({ status: "idle", hits: [] });
  const [editionKey, setEditionKey] = useState(0);

  const topPadding = useTopPadding();
  const isWide = useIsWide();
  const { openSettings } = useSettingsSheet();

  const loadHistory = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(HISTORY_KEY);
      if (stored) setHistory(JSON.parse(stored));
    } catch {}
  }, []);

  const loadLastSurah = useCallback(async () => {
    try {
      const lastId = await AsyncStorage.getItem(LAST_SURAH_KEY);
      if (lastId) {
        const sNum = parseInt(lastId, 10);
        const surah = SURAHS.find(s => s.number === sNum);
        if (surah) {
          const pos = await AsyncStorage.getItem(`al_hifz_pos_${sNum}`);
          // Progress is a bit hard to compute accurately without knowing total height
          // but we can guess from the saved offset if we had it. 
          // For now let's just show the surah.
          setLastSurah({
            surahNumber: sNum,
            surahName: surah.nameArabic,
            progress: pos ? 0.5 : 0, // Placeholder
          });
        }
      }
    } catch {}
  }, []);

  const loadPins = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(PINS_KEY);
      if (stored) setPins(JSON.parse(stored));
    } catch {}
  }, []);

  const loadDueCount = useCallback(async () => {
    try {
      // Count blocks, like the memorisation screen (review dates are stored per block).
      const reviews = await loadReviews();
      const due = dueBlocks(blocks, masteryMap, reviews).length;
      setDueCount(due);
      saveWidgetData({ dueCount: due }).then(refreshWidgets).catch(() => {});
      setReviewBannerDismissed(false);
    } catch {}
  }, [masteryMap, blocks]);

  const loadSearchHistory = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(SEARCH_HISTORY_KEY);
      if (stored) setSearchHistory((JSON.parse(stored) as string[]).slice(0, MAX_SEARCH_HISTORY));
    } catch {}
  }, []);

  const addSearchHistory = useCallback(async (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setSearchHistory((prev) => {
      const next = [trimmed, ...prev.filter((q) => q !== trimmed)].slice(0, MAX_SEARCH_HISTORY);
      AsyncStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const removeSearchHistory = useCallback(async (query: string) => {
    setSearchHistory((prev) => {
      const next = prev.filter((q) => q !== query);
      AsyncStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  useFocusEffect(useCallback(() => {
    loadHistory();
    loadLastSurah();
    loadPins();
    loadDueCount();
    loadSearchHistory();
  }, [loadHistory, loadLastSurah, loadPins, loadDueCount, loadSearchHistory]));

  const togglePin = useCallback(async (surahNumber: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setPins((prev) => {
      const next = prev.includes(surahNumber)
        ? prev.filter((n) => n !== surahNumber)
        : [...prev, surahNumber];
      AsyncStorage.setItem(PINS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const [vodShift, setVodShift] = useState(0);
  const vodData = useMemo(() => getVerseOfDay(Date.now() + vodShift * 86400000 * 37), [vodShift]);
  const dailyDua = useMemo(() => {
    const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
    return BUILT_IN_DUAS[dayOfYear % BUILT_IN_DUAS.length];
  }, []);

  const mineSet = useMemo(() => {
    const set = new Set<string>();
    blocks.forEach((b) => b.verses.forEach((v) => set.add(`${b.surahNumber}:${v.number}`)));
    return set;
  }, [blocks]);

  const editionKind: EditionKind | null = scope === "tafsir" ? "tafsir" : scope === "translation" ? kindForLang(translationLang) : null;

  // Translation / tafsir search runs on the texts saved on the device.
  React.useEffect(() => {
    const q = search.trim();
    if (!editionKind || q.length < 3) {
      setEdition({ status: "idle", hits: [] });
      return;
    }
    let alive = true;
    setEdition((e) => ({ ...e, status: "loading" }));
    searchEdition(editionKind, q)
      .then((hits) => {
        if (!alive) return;
        if (hits === null) setEdition({ status: "missing", hits: [] });
        else {
          setEdition({
            status: "ready",
            hits: hits.map((h) => ({
              surahNumber: h.surahNumber,
              surahNameArabic: SURAHS[h.surahNumber - 1].nameArabic,
              verseNumber: h.verseNumber,
              verseText: SURAHS[h.surahNumber - 1].verses[h.verseNumber - 1].text,
              note: h.text,
            })),
          });
        }
      })
      .catch(() => alive && setEdition({ status: "error", hits: [] }));
    return () => { alive = false; };
  }, [editionKind, search, editionKey]);

  const startDownload = useCallback(async () => {
    if (!editionKind) return;
    setEdition({ status: "downloading", hits: [] });
    try {
      await downloadEdition(editionKind);
      setEditionKey((k) => k + 1);
    } catch {
      setEdition({ status: "error", hits: [] });
    }
  }, [editionKind]);

  const { mode, filteredSurahs, verseResults, ref, corrected } = useMemo<{
    mode: SearchMode; filteredSurahs: Surah[]; verseResults: VerseResult[]; ref: Ref | null; corrected: string | null;
  }>(() => {
    const q = search.trim();
    const none = { ref: null, corrected: null };

    if (q === "") {
      const inJuz = juzFilter ? new Set(surahsInJuz(juzFilter)) : null;
      const list = SURAHS.filter(
        (s) =>
          (!inJuz || inJuz.has(s.number)) &&
          (revelationFilter === "all" || SURAH_TYPE[s.number] === revelationFilter),
      );
      return { mode: "surahs", filteredSurahs: list, verseResults: [], ...none };
    }

    const toResult = (surahNumber: number, verseNumber: number): VerseResult => ({
      surahNumber,
      surahNameArabic: SURAHS[surahNumber - 1].nameArabic,
      verseNumber,
      verseText: SURAHS[surahNumber - 1].verses[verseNumber - 1]?.text ?? null,
    });
    const keep = (h: { surahNumber: number; verseNumber: number }) =>
      (!juzFilter || juzOf(h.surahNumber, h.verseNumber) === juzFilter) &&
      (!surahFilter || h.surahNumber === surahFilter) &&
      (!onlyMine || mineSet.has(`${h.surahNumber}:${h.verseNumber}`));

    // "Go to" queries: 2:255, البقرة 255, سورة الكهف, صفحة 50, جزء 5, حزب 3.
    const target = parseRef(q);
    if (target?.type === "verse") {
      return { mode: "verse", filteredSurahs: [], verseResults: [toResult(target.surah, target.verse)], ref: null, corrected: null };
    }
    if (target?.type === "surah") {
      return { mode: "surahs", filteredSurahs: [SURAHS[target.surah - 1]], verseResults: [], ref: null, corrected: null };
    }
    if (target) return { mode: "surahs", filteredSurahs: [], verseResults: [], ref: target, corrected: null };

    const num = parseInt(q, 10);
    if (!isNaN(num) && num >= 1 && num <= 114 && /^\d+$/.test(q)) {
      const surah = SURAHS.find((s) => s.number === num);
      return { mode: "surahs", filteredSurahs: surah ? [surah] : [], verseResults: [], ...none };
    }

    if (scope === "translation" || scope === "tafsir") {
      return { mode: "surahs", filteredSurahs: [], verseResults: edition.hits.filter(keep), ...none };
    }

    // Arabic search ignores vowel marks and letter variants (see utils/arabicSearch).
    const isArabicSearch = /[\u0600-\u06FF]/.test(q);
    if (isArabicSearch && q.length >= 2) {
      const surahMatches = scope === "quran" ? SURAHS.filter((s) => textMatches(s.nameArabic, q)) : [];
      let hits = scope === "root" ? searchByRoot(q) : searchVerses(q);
      let fixed: string | null = null;
      if (hits.length === 0 && scope === "quran") {
        const fuzzy = searchFuzzy(q);
        if (fuzzy) {
          hits = fuzzy.hits;
          fixed = fuzzy.corrected;
        }
      }
      return { mode: "surahs", filteredSurahs: surahMatches, verseResults: hits.filter(keep).map((h) => toResult(h.surahNumber, h.verseNumber)), ref: null, corrected: fixed };
    }

    const matched = SURAHS.filter((s) => s.nameTranslit.toLowerCase().includes(q.toLowerCase()));
    return { mode: "surahs", filteredSurahs: matched, verseResults: [], ...none };
  }, [search, juzFilter, revelationFilter, scope, surahFilter, onlyMine, mineSet, edition.hits]);

  const suggestions = useMemo(
    () => (scope === "quran" && /[\u0600-\u06FF]/.test(search) ? suggestWords(search) : []),
    [scope, search],
  );

  const showFilters = search.trim() === "";

  const navigateToSurah = useCallback((surahNumber: number) => {
    router.push({ pathname: "/surah/[id]", params: { id: String(surahNumber) } });
  }, []);

  const showBanner = dueCount > 0 && !reviewBannerDismissed && showFilters;

  return (
    <View style={[styles.container, { backgroundColor: colors.bgDark }]}>
      <View style={[styles.innerContainer, { paddingTop: topPadding }]}>

      <FlatList
        data={mode === "surahs" ? filteredSurahs : []}
        keyExtractor={(s) => String(s.number)}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              {/* On wide screens the side menu already shows the app name. */}
              <Text style={[styles.appTitle, { color: colors.textPrimary }]}>{isWide ? "" : "الحفظ"}</Text>
              <View style={styles.headerActions}>
                <Pressable
                  onPress={openRandomSurah}
                  accessibilityRole="button"
                  accessibilityLabel="سورة عشوائية"
                  style={[styles.headerBtn, paper.surface("soft")]}
                >
                  <Ionicons name="shuffle" size={20} color={colors.textSecondary} />
                </Pressable>
                <Pressable
                  onPress={openSettings}
                  accessibilityRole="button"
                  accessibilityLabel="الإعدادات"
                  style={[styles.headerBtn, paper.surface("soft")]}
                >
                  <Ionicons name="settings-outline" size={20} color={colors.textSecondary} />
                </Pressable>
              </View>
            </View>
            {showBanner && (
              <Pressable
                onPress={() => { setReviewBannerDismissed(true); router.push("/review"); }}
                style={[styles.reviewBanner, { backgroundColor: colors.gold + "18", borderColor: colors.gold + "50" }]}
              >
                <View style={styles.reviewBannerContent}>
                  <Text style={[styles.reviewBannerText, { color: colors.gold }]}>
                    لديك {dueCount} كتلة للمراجعة — اضغط للبدء
                  </Text>
                  <Ionicons name="chevron-back-outline" size={16} color={colors.gold} />
                </View>
                <Pressable onPress={(e) => { e.stopPropagation(); setReviewBannerDismissed(true); }} hitSlop={10}>
                  <Ionicons name="close" size={16} color={colors.gold + "90"} />
                </Pressable>
              </Pressable>
            )}

            {showFilters && <NextPrayerCard />}
            {showFilters && showVerseOfDay && !vodDismissed && (
              <View style={styles.vodContainer}>
                <VerseOfDayWidget
                  surahNumber={vodData.surahNumber}
                  verseNumber={vodData.verseNumber}
                  colors={colors}
                  arabicFont={arabicFontFamily}
                  onDismiss={() => setVodDismissed(true)}
                  onNext={() => setVodShift((n) => n + 1)}
                />
              </View>
            )}

            {showFilters && <HomeDiscover />}

            {showFilters && lastSurah && (
              <View style={styles.continueContainer}>
                <ContinueReadingCard data={lastSurah} colors={colors} />
              </View>
            )}

            {showFilters && (
              <View style={styles.duaContainer}>
                <DailyDuaWidget dua={dailyDua} colors={colors} onOpen={() => setSelectedDua(dailyDua)} />
              </View>
            )}

            <View style={[styles.searchContainer, paper.surface("soft")]}>
              {search.length > 0 && (
                <Pressable onPress={() => setSearch("")}>
                  <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                </Pressable>
              )}
              <TextInput
                style={[styles.searchInput, { color: colors.textPrimary }]}
                placeholder="ابحث عن سورة، آية، أو نص..."
                placeholderTextColor={colors.textMuted}
                value={search}
                onChangeText={(t) => { setSearch(t); setVisibleResults(RESULTS_PAGE); }}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
                onSubmitEditing={() => {
                  if (search.trim()) addSearchHistory(search);
                }}
                returnKeyType="search"
                textAlign="right"
                autoCorrect={false}
                autoCapitalize="none"
              />
              {Platform.OS === "web" && hasVoice() && (
                <Pressable onPress={() => startVoice((t) => { setSearch(t); addSearchHistory(t); })} accessibilityRole="button" accessibilityLabel="بحث صوتي" hitSlop={8}>
                  <Ionicons name="mic-outline" size={18} color={colors.gold} />
                </Pressable>
              )}
              <Pressable onPress={() => router.push("/recite-search")} accessibilityRole="button" accessibilityLabel="ابحث عن آية بتلاوتها" hitSlop={8}>
                <Ionicons name="musical-notes-outline" size={18} color={colors.gold} />
              </Pressable>
              <Ionicons name="search" size={16} color={colors.textMuted} />
            </View>

            {!showFilters && (
              <>
                <View style={styles.scopeRow}>
                  {SCOPES.map((sc) => {
                    const active = scope === sc.key;
                    return (
                      <Pressable
                        key={sc.key}
                        onPress={() => { setScope(sc.key); setVisibleResults(RESULTS_PAGE); }}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        style={[styles.filterChip, paper.surface("soft"), active && { borderColor: colors.gold, backgroundColor: colors.gold + "26" }]}
                      >
                        <Text style={[styles.filterChipText, { color: active ? colors.gold : colors.textSecondary }]}>{sc.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <View style={styles.scopeRow}>
                  <Pressable
                    onPress={() => (juzFilter ? setJuzFilter(null) : setJuzPickerOpen(true))}
                    style={[styles.filterChip, paper.surface("soft"), !!juzFilter && { borderColor: colors.gold, backgroundColor: colors.gold + "26" }]}
                  >
                    <Text style={[styles.filterChipText, { color: juzFilter ? colors.gold : colors.textSecondary }]}>{juzFilter ? `الجزء ${juzFilter}` : "الجزء"}</Text>
                    <Ionicons name={juzFilter ? "close" : "chevron-down"} size={14} color={juzFilter ? colors.gold : colors.textSecondary} />
                  </Pressable>
                  <Pressable
                    onPress={() => (surahFilter ? setSurahFilter(null) : setSurahPickerOpen(true))}
                    style={[styles.filterChip, paper.surface("soft"), !!surahFilter && { borderColor: colors.gold, backgroundColor: colors.gold + "26" }]}
                  >
                    <Text style={[styles.filterChipText, { color: surahFilter ? colors.gold : colors.textSecondary }]}>
                      {surahFilter ? SURAHS[surahFilter - 1].nameArabic : "السورة"}
                    </Text>
                    <Ionicons name={surahFilter ? "close" : "chevron-down"} size={14} color={surahFilter ? colors.gold : colors.textSecondary} />
                  </Pressable>
                  <Pressable
                    onPress={() => setOnlyMine((v) => !v)}
                    accessibilityState={{ selected: onlyMine }}
                    style={[styles.filterChip, paper.surface("soft"), onlyMine && { borderColor: colors.gold, backgroundColor: colors.gold + "26" }]}
                  >
                    <Text style={[styles.filterChipText, { color: onlyMine ? colors.gold : colors.textSecondary }]}>ضمن حفظي</Text>
                  </Pressable>
                </View>
              </>
            )}

            {suggestions.length > 0 && searchFocused && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestRow} keyboardShouldPersistTaps="handled">
                {suggestions.map((sg) => (
                  <Pressable key={sg} onPress={() => { setSearch(sg); addSearchHistory(sg); }} style={[styles.filterChip, paper.surface("soft")]}>
                    <Text style={[styles.filterChipText, { color: colors.textPrimary }]}>{sg}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}

            {showFilters && (
              <View style={styles.filterRow}>
                {([["all", "الكل"], ["mecquoise", "مكية"], ["médinoise", "مدنية"]] as const).map(([key, label]) => {
                  const active = revelationFilter === key;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => setRevelationFilter(key)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[styles.filterChip, paper.surface("soft"), active && { borderColor: colors.gold, backgroundColor: colors.gold + "26" }]}
                    >
                      <Text style={[styles.filterChipText, { color: active ? colors.gold : colors.textSecondary }]}>{label}</Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => (juzFilter ? setJuzFilter(null) : setJuzPickerOpen(true))}
                  accessibilityRole="button"
                  accessibilityLabel={juzFilter ? `إلغاء تصفية الجزء ${juzFilter}` : "اختيار جزء"}
                  style={[styles.filterChip, paper.surface("soft"), !!juzFilter && { borderColor: colors.gold, backgroundColor: colors.gold + "26" }]}
                >
                  <Text style={[styles.filterChipText, { color: juzFilter ? colors.gold : colors.textSecondary }]}>
                    {juzFilter ? `الجزء ${juzFilter}` : "الجزء"}
                  </Text>
                  <Ionicons name={juzFilter ? "close" : "chevron-down"} size={14} color={juzFilter ? colors.gold : colors.textSecondary} />
                </Pressable>
              </View>
            )}

            <Modal visible={juzPickerOpen} transparent animationType="fade" onRequestClose={() => setJuzPickerOpen(false)}>
              <Pressable style={styles.juzOverlay} onPress={() => setJuzPickerOpen(false)}>
                <Pressable style={[styles.juzSheet, paper.surface("strong")]} onPress={() => {}}>
                  <Text style={[styles.juzTitle, { color: colors.textPrimary }]}>اختر الجزء</Text>
                  <View style={styles.juzGrid}>
                    {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => (
                      <Pressable
                        key={j}
                        onPress={() => { setJuzFilter(j); setJuzPickerOpen(false); }}
                        accessibilityRole="button"
                        accessibilityLabel={`الجزء ${j}`}
                        style={[styles.juzCell, { borderColor: colors.border, backgroundColor: colors.bgSurface }]}
                      >
                        <Text style={[styles.juzCellText, { color: colors.textPrimary }]}>{j}</Text>
                      </Pressable>
                    ))}
                  </View>
                </Pressable>
              </Pressable>
            </Modal>

            <Modal visible={surahPickerOpen} transparent animationType="fade" onRequestClose={() => setSurahPickerOpen(false)}>
              <Pressable style={styles.juzOverlay} onPress={() => setSurahPickerOpen(false)}>
                <Pressable style={[styles.juzSheet, paper.surface("strong"), { maxHeight: "75%" }]} onPress={() => {}}>
                  <Text style={[styles.juzTitle, { color: colors.textPrimary }]}>اختر السورة</Text>
                  <ScrollView>
                    {SURAHS.map((su) => (
                      <Pressable
                        key={su.number}
                        onPress={() => { setSurahFilter(su.number); setSurahPickerOpen(false); }}
                        style={{ paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, flexDirection: "row-reverse", gap: 10 }}
                      >
                        <Text style={{ color: colors.textMuted, width: 30, textAlign: "center" }}>{su.number}</Text>
                        <Text style={{ color: colors.textPrimary, fontSize: 16 }}>{su.nameArabic}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </Pressable>
              </Pressable>
            </Modal>

            {searchFocused && search.trim() === "" && searchHistory.length > 0 && (
              <View style={styles.searchHistorySection}>
                <Text style={[styles.searchHistoryLabel, { color: colors.textMuted }]}>عمليات بحث سابقة</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.searchHistoryScroll}>
                  {searchHistory.map((q) => (
                    <View key={q} style={[styles.searchHistoryChip, paper.surface("soft")]}>
                      <Pressable onPress={() => { setSearch(q); addSearchHistory(q); }}>
                        <Text style={[styles.searchHistoryChipText, { color: colors.textPrimary }]}>{q}</Text>
                      </Pressable>
                      <Pressable onPress={() => removeSearchHistory(q)} hitSlop={8}>
                        <Ionicons name="close-circle" size={14} color={colors.textMuted} />
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}

            {showFilters && history.length > 0 && (
              <View style={styles.historySection}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.historyScroll}>
                  <Text style={[styles.historySectionLabel, { color: colors.textMuted }]}>سبق قراءته</Text>
                  {history.map((num) => (
                    <HistoryChip key={num} surahNumber={num} colors={colors} onPress={() => navigateToSurah(num)} />
                  ))}
                </ScrollView>
              </View>
            )}

            {showFilters && pins.length > 0 && (
              <View style={styles.pinsSection}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pinsScroll}>
                  <Text style={[styles.pinsSectionLabel, { color: colors.textMuted }]}>المثبتة</Text>
                  {pins.map((num) => (
                    <PinChip key={num} surahNumber={num} colors={colors} onUnpin={() => togglePin(num)} />
                  ))}
                </ScrollView>
              </View>
            )}

            {ref && (
              <Pressable
                onPress={async () => {
                  const type = ref.type === "page" ? "page" : ref.type;
                  const num = ref.type === "page" ? ref.page : ref.type === "juz" ? ref.juz : ref.type === "hizb" ? ref.hizb : 0;
                  await AsyncStorage.setItem("al_hifz_mushaf_jump_target", JSON.stringify({ type, num }));
                  router.push("/mushaf");
                }}
                style={[styles.refCard, { backgroundColor: colors.bgCard, borderColor: colors.gold + "60" }]}
                accessibilityRole="button"
              >
                <Ionicons name="open-outline" size={20} color={colors.gold} />
                <Text style={{ color: colors.gold, fontSize: 16, fontWeight: "600" }}>
                  فتح {ref.type === "page" ? `الصفحة ${ref.page}` : ref.type === "juz" ? `الجزء ${ref.juz}` : ref.type === "hizb" ? `الحزب ${ref.hizb}` : ""} في المصحف
                </Text>
              </Pressable>
            )}
            {corrected && (
              <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>لا نتائج مطابقة تمامًا، نتائج قريبة من «{corrected}»</Text>
            )}
            {scope === "root" && search.trim().length > 0 && verseResults.length > 0 && (
              <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>نتائج تقريبية بحسب جذر الكلمة</Text>
            )}
            {editionKind && search.trim().length >= 3 && edition.status !== "ready" && edition.status !== "idle" && (
              <View style={[styles.refCard, { backgroundColor: colors.bgCard, borderColor: colors.border }]}>
                {edition.status === "loading" || edition.status === "downloading" ? (
                  <Text style={{ color: colors.textSecondary }}>{edition.status === "downloading" ? "جارٍ التحميل..." : "جارٍ البحث..."}</Text>
                ) : (
                  <Pressable onPress={startDownload} accessibilityRole="button" style={{ flexDirection: "row-reverse", gap: 10, alignItems: "center" }}>
                    <Ionicons name="cloud-download-outline" size={20} color={colors.gold} />
                    <Text style={{ color: colors.gold, fontWeight: "600" }}>
                      {edition.status === "error" ? "تعذّر التحميل، أعد المحاولة" : "حمّل النص للبحث فيه (مرة واحدة، ثم يعمل دون اتصال)"}
                    </Text>
                  </Pressable>
                )}
              </View>
            )}
            {editionKind && edition.status === "ready" && edition.hits.length === 0 && (
              <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>لا نتائج</Text>
            )}

            {verseResults.length > 0 && (
              <View style={styles.verseResultsSection}>
                <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
                  {mode === "verse" ? "الآية" : `${verseResults.length} آية مطابقة`}
                </Text>
                {verseResults.slice(0, visibleResults).map((res, i) => (
                  <VerseResultCard
                    key={`${res.surahNumber}-${res.verseNumber}-${i}`}
                    result={res}
                    colors={colors}
                    arabicFont={arabicFontFamily}
                    query={mode === "verse" ? "" : search.trim()}
                  />
                ))}
                {verseResults.length > visibleResults && (
                  <Pressable
                    onPress={() => setVisibleResults((n) => n + RESULTS_PAGE)}
                    style={[styles.moreBtn, { borderColor: colors.border, backgroundColor: colors.bgCard }]}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.moreBtnText, { color: colors.gold }]}>
                      عرض المزيد ({verseResults.length - visibleResults} متبقية)
                    </Text>
                  </Pressable>
                )}
                <View style={{ height: 16 }} />
                {filteredSurahs.length > 0 && (
                  <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>السور المطابقة</Text>
                )}
              </View>
            )}
          </>
        }
        renderItem={({ item }) => (
          <SurahCard
            surah={item}
            colors={colors}
            isPinned={pins.includes(item.number)}
            onPress={() => navigateToSurah(item.number)}
            onLongPress={() => togglePin(item.number)}
          />
        )}
        ListEmptyComponent={
          search.trim() !== "" && !ref && verseResults.length === 0 && !(editionKind && edition.status !== "idle" && edition.status !== "ready") ? (
            <View style={styles.emptyState}>
              <Ionicons name="search" size={40} color={colors.textMuted} />
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>لا توجد نتائج</Text>
            </View>
          ) : null
        }
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        contentContainerStyle={[styles.listContent, { paddingBottom: Platform.OS === "web" ? 34 : 120 }]}
        showsVerticalScrollIndicator={false}
      />

      <Modal visible={!!selectedDua} animationType="fade" transparent>
        <Pressable style={styles.modalOverlay} onPress={() => setSelectedDua(null)}>
          <View style={[styles.duaModalContent, paper.surface("strong")]}>
            <View style={styles.duaModalHeader}>
              <Text style={[styles.duaModalTitle, { color: colors.textPrimary }]}>{selectedDua?.title}</Text>
              <Pressable onPress={() => setSelectedDua(null)}>
                <Ionicons name="close" size={24} color={colors.textMuted} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.duaModalBody}>
              <Text style={[styles.duaModalText, { color: colors.textPrimary, fontFamily: arabicFontFamily }]}>
                {selectedDua?.arabic}
              </Text>
              {selectedDua?.source && (
                <Text style={[styles.duaModalSource, { color: colors.textMuted }]}>المصدر: {selectedDua.source}</Text>
              )}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>

      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center" },
  innerContainer: {
    flex: 1,
    width: "100%",
    maxWidth: Platform.OS === "web" ? 640 : undefined,
  },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  appTitle: { fontFamily: "Amiri_400Regular", fontSize: 28, textAlign: "auto" },
  headerActions: { flexDirection: "row", gap: 8 },
  headerBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  gearBtn: { padding: 4 },
  reviewBanner: {
    flexDirection: "row", alignItems: "center",
    marginHorizontal: 16, marginBottom: 8,
    borderRadius: 12, borderWidth: 1,
    paddingHorizontal: 14, paddingVertical: 10,
    gap: 8,
  },
  reviewBannerContent: { flex: 1, flexDirection: "row", alignItems: "center", gap: 4 },
  reviewBannerText: { fontFamily: "IBMPlexSansArabic_600SemiBold", fontSize: 13, textAlign: "auto", flex: 1 },
  vodContainer: { paddingHorizontal: 16, marginBottom: 10 },
  vodWidget: { padding: 16, borderRadius: 16, gap: 10 },
  vodActions: { flexDirection: "row", gap: 8 },
  vodBtn: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7 },
  vodBtnText: { fontFamily: "IBMPlexSansArabic_400Regular", fontSize: 12 },
  vodTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  vodBadgeText: { fontFamily: "IBMPlexSansArabic_600SemiBold", fontSize: 11 },
  vodRef: { flexDirection: "row", alignItems: "center", gap: 8 },
  vodRefText: { fontFamily: "IBMPlexSansArabic_400Regular", fontSize: 12 },
  vodText: { fontSize: 20, textAlign: "auto", lineHeight: 38 },
  duaFooter: { flexDirection: "row", alignItems: "center", justifyContent: "flex-start", gap: 4, marginTop: 4 },
  duaTapHint: { fontFamily: "IBMPlexSansArabic_500Medium", fontSize: 11 },
  continueContainer: { paddingHorizontal: 16, marginBottom: 12 },
  continueCard: { paddingVertical: 16, paddingHorizontal: 4 },
  continueHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  continueBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  continueBadgeText: { fontFamily: "IBMPlexSansArabic_600SemiBold", fontSize: 11 },
  continueSurahName: { fontSize: 18, fontFamily: "IBMPlexSansArabic_700Bold" },
  continueBody: { gap: 12 },
  progressContainer: { flexDirection: "row", alignItems: "center", gap: 10 },
  progressBar: { flex: 1, height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },
  progressText: { fontFamily: "IBMPlexSansArabic_600SemiBold", fontSize: 12, minWidth: 35 },
  continueBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    paddingVertical: 10, borderRadius: 12, gap: 8,
  },
  continueBtnText: { fontFamily: "IBMPlexSansArabic_700Bold", fontSize: 14 },
  sectionTitle: { fontSize: 12, fontFamily: "IBMPlexSansArabic_600SemiBold", marginHorizontal: 18, marginBottom: 8, textAlign: "auto" },
  verseResultsSection: { paddingHorizontal: 16, marginBottom: 12 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", alignItems: "center", padding: 20 },
  duaModalContent: { width: "100%", maxHeight: "80%", borderRadius: 24, padding: 24, gap: 16 },
  duaModalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  duaModalTitle: { fontSize: 20, fontFamily: "IBMPlexSansArabic_700Bold" },
  duaModalBody: { gap: 16 },
  duaModalText: { fontSize: 22, textAlign: "auto", lineHeight: 40 },
  duaModalSource: { fontSize: 13, color: "#888", textAlign: "auto", marginTop: 8 },
  duaContainer: { paddingHorizontal: 16, marginBottom: 12 },
  duaWidget: { paddingVertical: 16, paddingHorizontal: 4, gap: 8 },
  duaHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  duaBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  duaBadgeText: { fontFamily: "IBMPlexSansArabic_600SemiBold", fontSize: 11 },
  duaTitle: { fontSize: 16, fontFamily: "IBMPlexSansArabic_700Bold" },
  duaText: { fontSize: 15, fontFamily: "IBMPlexSansArabic_400Regular", textAlign: "auto", lineHeight: 24 },
  searchContainer: {
    flexDirection: "row", alignItems: "center", borderRadius: 6,
    marginHorizontal: 16, marginBottom: 8, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, gap: 8,
  },
  searchInput: { flex: 1, fontFamily: "IBMPlexSansArabic_400Regular", fontSize: 15, padding: 0 },
  searchHistorySection: { marginHorizontal: 16, marginTop: -2, marginBottom: 6 },
  searchHistoryLabel: { fontFamily: "IBMPlexSansArabic_500Medium", fontSize: 11, marginBottom: 6, textAlign: "auto" },
  searchHistoryScroll: { gap: 8, flexDirection: "row" },
  searchHistoryChip: {
    borderRadius: 20, borderWidth: 1, paddingLeft: 6, paddingRight: 10, paddingVertical: 5,
    flexDirection: "row", alignItems: "center", gap: 5,
  },
  searchHistoryChipText: { fontFamily: "IBMPlexSansArabic_400Regular", fontSize: 13 },
  historySection: { marginBottom: 4 },
  historyScroll: { paddingHorizontal: 16, gap: 8, alignItems: "center" },
  historySectionLabel: { fontFamily: "IBMPlexSansArabic_500Medium", fontSize: 11, marginRight: 4 },
  historyChip: {
    borderRadius: 6, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6,
    flexDirection: "row", alignItems: "center", gap: 6,
  },
  historyChipArabic: { fontFamily: SURAH_NAME_FONT, fontSize: 15 },
  historyChipNum: { fontFamily: "IBMPlexSansArabic_500Medium", fontSize: 10 },
  pinsSection: { marginBottom: 4 },
  pinsScroll: { paddingHorizontal: 16, gap: 8, alignItems: "center" },
  pinsSectionLabel: { fontFamily: "IBMPlexSansArabic_500Medium", fontSize: 11, marginRight: 4 },
  pinChip: {
    borderRadius: 6, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6,
    flexDirection: "row", alignItems: "center", gap: 6,
  },
  pinChipText: { fontFamily: SURAH_NAME_FONT, fontSize: 15 },
  listContent: { paddingHorizontal: 16 },
  card: { borderBottomWidth: 1 },
  cardInner: { flexDirection: "row", alignItems: "center", paddingVertical: 14, paddingHorizontal: 8, gap: 12 },
  verseCount: { fontFamily: "IBMPlexSansArabic_400Regular", fontSize: 12 },
  arabicName: { flex: 1, fontFamily: SURAH_NAME_FONT, fontSize: 20, textAlign: "auto" },
  numberText: { width: 34, fontFamily: "IBMPlexSansArabic_600SemiBold", fontSize: 14, textAlign: "center" },
  verseResultContainer: { paddingHorizontal: 16, paddingBottom: 12 },
  verseResultLabel: { fontFamily: "IBMPlexSansArabic_500Medium", fontSize: 12, textAlign: "auto", marginBottom: 8 },
  verseCard: { borderRadius: 6, padding: 16, borderWidth: 1, gap: 12 },
  verseCardTop: { flexDirection: "row-reverse", alignItems: "center", gap: 10, justifyContent: "flex-end" },
  verseRefBadge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1 },
  verseRefText: { fontFamily: "IBMPlexSansArabic_700Bold", fontSize: 13 },
  verseCardName: { fontSize: 18, textAlign: "auto" },
  verseCardText: { fontSize: 22, textAlign: "auto", lineHeight: 42 },
  moreBtn: { minHeight: 44, borderWidth: 1, borderRadius: 12, alignItems: "center", justifyContent: "center", marginTop: 4 },
  moreBtnText: { fontFamily: "IBMPlexSansArabic_400Regular", fontSize: 15 },
  filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 10 },
  filterChip: { minHeight: 36, paddingHorizontal: 14, borderRadius: 6, borderWidth: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  filterChipText: { fontFamily: "IBMPlexSansArabic_400Regular", fontSize: 14 },
  juzOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center", padding: 16 },
  juzSheet: { width: "100%", maxWidth: 420, borderRadius: 20, borderWidth: 1, padding: 16 },
  juzTitle: { fontFamily: "IBMPlexSansArabic_400Regular", fontSize: 18, textAlign: "auto", marginBottom: 12 },
  juzGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" },
  juzCell: { width: 52, height: 44, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  juzCellText: { fontFamily: "IBMPlexSansArabic_600SemiBold", fontSize: 15 },
  verseCardMissing: { fontFamily: "IBMPlexSansArabic_400Regular", fontSize: 14, textAlign: "auto" },
  verseCardPage: { fontSize: 12 },
  verseCardPlay: { marginEnd: "auto" },
  verseCardNote: { fontSize: 13, lineHeight: 20, textAlign: "auto", paddingTop: 4 },
  refCard: { flexDirection: "row-reverse", alignItems: "center", gap: 10, borderWidth: 1, borderRadius: 10, padding: 14, marginHorizontal: 16, marginBottom: 10 },
  scopeRow: { flexDirection: "row-reverse", gap: 8, paddingHorizontal: 16, paddingBottom: 8, flexWrap: "wrap" },
  suggestRow: { flexDirection: "row-reverse", gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  verseCardNav: { flexDirection: "row-reverse", alignItems: "center", gap: 4, justifyContent: "flex-end", paddingTop: 2 },
  verseCardNavText: { fontFamily: "IBMPlexSansArabic_600SemiBold", fontSize: 12, textAlign: "auto" },
  emptyState: { alignItems: "center", paddingTop: 60, gap: 12 },
  emptyText: { fontFamily: "IBMPlexSansArabic_600SemiBold", fontSize: 16 },
});
