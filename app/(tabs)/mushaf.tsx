import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { router, useFocusEffect } from "expo-router";
import { useSurface } from "@/utils/useSurface";
import { useTopPadding } from "@/utils/layout";
import { useSettings } from "@/contexts/SettingsContext";
import { fmtDigits } from "@/utils/digits";
import { getFontSizeMultiplier, SURAH_DISPLAY_FONT } from "@/constants/themes";
import { useMastery } from "@/contexts/MasteryContext";
import { SURAHS } from "@/constants/quranData";
import { PAGE_STARTS } from "@/constants/pageStarts";
import { HIZB_START } from "@/constants/quranMeta";
import { pageOf } from "@/utils/pages";
import { HIGHLIGHTS, useAnnotations, verseKey, type AnnotationMap } from "@/utils/annotations";
import { parseRef } from "@/utils/searchRef";
import { highlightWords, searchVerses } from "@/utils/arabicSearch";
import { JumpModal } from "@/components/JumpModal";
import { TafsirSheet } from "@/components/TafsirSheet";

const MUSHAF_POS_KEY = "al_hifz_mushaf_page";
const MUSHAF_ZOOM_KEY = "al_hifz_mushaf_zoom";
const PAGE_MARKS_KEY = "al_hifz_page_marks";
const MUSHAF_JUMP_TARGET = "al_hifz_mushaf_jump_target";
const MASTERY_COLORS = ["#4A5880", "#E67E22", "#C9A227", "#27AE60"] as const;
const TOTAL_PAGES = PAGE_STARTS.length; // 604
const TOTAL_SPREADS = Math.ceil(TOTAL_PAGES / 2); // 302: pages 1-2, 3-4, ...
const BISMILLAH = SURAHS[0].verses[0].text.replace(/^\uFEFF/, "").normalize("NFC");

type ThemeColors = ReturnType<typeof useSettings>["colors"];

function stripDiacritics(text: string): string {
  return text.replace(/[\u064B-\u065F\u0670]/g, "");
}

// ── Pagination ───────────────────────────────────────────────────────────────

interface VerseEntry { verseNumber: number; text: string }

type PageEntry =
  | { type: "surah_header"; surahNumber: number; key: string }
  | { type: "marker"; label: string; strong: boolean; key: string }
  | { type: "verses"; surahNumber: number; verses: VerseEntry[]; key: string };

interface PageData {
  number: number;
  /** Surah the page opens in (shown in the page header). */
  surahNumber: number;
  juz: number;
  entries: PageEntry[];
}

const SURAH_BY_NUM = new Map(SURAHS.map(s => [s.number, s]));
const HIZB_AT = new Map<string, number>();
HIZB_START.forEach((h, i) => HIZB_AT.set(`${h.surah}:${h.verse}`, i + 1));

function cmp(a: readonly [number, number], b: readonly [number, number]) {
  return a[0] - b[0] || a[1] - b[1];
}

function juzAt(surah: number, verse: number): number {
  let hizb = 1;
  for (let i = 0; i < HIZB_START.length; i++) {
    if (cmp([HIZB_START[i].surah, HIZB_START[i].verse], [surah, verse]) <= 0) hizb = i + 1;
    else break;
  }
  return Math.ceil(hizb / 2);
}

const PAGE_CACHE = new Map<number, PageData>();

function getPage(p: number): PageData {
  const cached = PAGE_CACHE.get(p);
  if (cached) return cached;
  const [startSurah, startVerse] = PAGE_STARTS[p - 1];
  const end = p < TOTAL_PAGES ? PAGE_STARTS[p] : ([115, 1] as const);
  const entries: PageEntry[] = [];
  let run: VerseEntry[] = [];
  let runSurah = startSurah;
  const flush = () => {
    if (run.length > 0) {
      entries.push({ type: "verses", surahNumber: runSurah, verses: run, key: `v${runSurah}_${run[0].verseNumber}` });
      run = [];
    }
  };
  for (let sn = startSurah; sn <= 114; sn++) {
    const surah = SURAH_BY_NUM.get(sn);
    if (!surah) break;
    for (const verse of surah.verses) {
      if (sn === startSurah && verse.number < startVerse) continue;
      if (cmp([sn, verse.number], end) >= 0) {
        flush();
        const data = { number: p, surahNumber: startSurah, juz: juzAt(startSurah, startVerse), entries };
        PAGE_CACHE.set(p, data);
        return data;
      }
      if (verse.number === 1) {
        flush();
        entries.push({ type: "surah_header", surahNumber: sn, key: `h${sn}` });
      }
      const hizb = HIZB_AT.get(`${sn}:${verse.number}`);
      if (hizb !== undefined && !(sn === 1 && verse.number === 1)) {
        flush();
        entries.push(
          hizb % 2 === 1
            ? { type: "marker", label: `الجزء ${(hizb + 1) / 2}`, strong: true, key: `m${hizb}` }
            : { type: "marker", label: `الحزب ${hizb}`, strong: false, key: `m${hizb}` },
        );
      }
      runSurah = sn;
      run.push({ verseNumber: verse.number, text: verse.text });
    }
  }
  flush();
  const data = { number: p, surahNumber: startSurah, juz: juzAt(startSurah, startVerse), entries };
  PAGE_CACHE.set(p, data);
  return data;
}

// ── Page pieces ──────────────────────────────────────────────────────────────

function SurahBanner({ surahNumber, colors }: { surahNumber: number; colors: ThemeColors }) {
  const surah = SURAH_BY_NUM.get(surahNumber)!;
  return (
    <View style={[bnStyles.box, { borderColor: colors.gold + "70" }]}>
      <Text style={[bnStyles.name, { color: colors.gold }]}>{surah.nameArabic}</Text>
      {surahNumber !== 1 && surahNumber !== 9 && (
        <Text style={[bnStyles.bism, { color: colors.textSecondary }]}>{BISMILLAH}</Text>
      )}
    </View>
  );
}

const bnStyles = StyleSheet.create({
  box: { borderTopWidth: 1, borderBottomWidth: 1, marginVertical: 10, paddingVertical: 8, alignItems: "center" },
  name: { fontFamily: SURAH_DISPLAY_FONT, fontSize: 26, textAlign: "center" },
  bism: { fontSize: 18, marginTop: 4, textAlign: "center" },
});

function Marker({ label, strong, colors }: { label: string; strong: boolean; colors: ThemeColors }) {
  return (
    <View style={mkStyles.row}>
      <View style={[mkStyles.line, { backgroundColor: colors.border }]} />
      <Text style={[mkStyles.text, { color: strong ? colors.gold : colors.textMuted, fontWeight: strong ? "700" : "500" }]}>
        {label}
      </Text>
      <View style={[mkStyles.line, { backgroundColor: colors.border }]} />
    </View>
  );
}

const mkStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", marginVertical: 6, gap: 10 },
  line: { flex: 1, height: 1 },
  text: { fontSize: 12 },
});

function VerseRun({
  entry, colors, arabicFont, fontSize, lineHeight, masteryMap, query, notes, onVersePress, onVerseLongPress,
}: {
  notes: AnnotationMap;
  entry: Extract<PageEntry, { type: "verses" }>;
  colors: ThemeColors;
  arabicFont?: string;
  fontSize: number;
  lineHeight: number;
  masteryMap: Record<string, number>;
  query: string;
  onVersePress: (surah: number, verse: number) => void;
  onVerseLongPress: (surah: number, verse: number) => void;
}) {
  const { arabicDigits } = useSettings();
  const markerSize = fontSize * 0.6;
  let best = 0;
  for (const v of entry.verses) {
    const m = (masteryMap[`${entry.surahNumber}:${v.verseNumber}`] as number) ?? 0;
    if (m > best) best = m;
  }
  return (
    <View>
      {best > 0 && <View style={[vrStyles.dot, { backgroundColor: MASTERY_COLORS[best] }]} />}
      <Text style={[vrStyles.text, { color: colors.textPrimary, fontFamily: arabicFont, fontSize, lineHeight }]}>
        {entry.verses.map(v => (
          <Text
            key={v.verseNumber}
            style={notes[verseKey(entry.surahNumber, v.verseNumber)]?.color ? { backgroundColor: HIGHLIGHTS[notes[verseKey(entry.surahNumber, v.verseNumber)]!.color!].bg } : undefined}
            onPress={() => onVersePress(entry.surahNumber, v.verseNumber)}
            onLongPress={() => onVerseLongPress(entry.surahNumber, v.verseNumber)}
          >
            {(query ? highlightWords(v.text, query).map((w) => ({ text: w.text, hit: w.hit })) : [{ text: v.text, hit: false }]).map((seg, i) =>
              seg.hit ? (
                <Text key={i} style={{ backgroundColor: colors.gold + "40", color: colors.textPrimary }}>{seg.text}</Text>
              ) : (
                <Text key={i}>{seg.text}</Text>
              ),
            )}
            <Text style={{ color: colors.rubric, fontSize: markerSize }}>{` ﴿${fmtDigits(v.verseNumber, arabicDigits)}﴾${notes[verseKey(entry.surahNumber, v.verseNumber)]?.note ? "✎" : ""} `}</Text>
          </Text>
        ))}
      </Text>
    </View>
  );
}

const vrStyles = StyleSheet.create({
  // Justified like a printed page; the last line starts on the right.
  text: { textAlign: "justify", writingDirection: "rtl" },
  dot: { position: "absolute", left: -2, top: 6, width: 6, height: 6, borderRadius: 3 },
});

function MushafPage({
  pageNumber, scrollable, colors, arabicFont, fontSize, lineHeight, masteryMap, query, notes, marked, onToggleMark, onVersePress, onVerseLongPress,
}: {
  notes: AnnotationMap;
  marked: boolean;
  onToggleMark: (page: number) => void;
  pageNumber: number;
  /** Side-by-side layout: the page has a fixed height and scrolls inside. */
  scrollable: boolean;
  colors: ThemeColors;
  arabicFont?: string;
  fontSize: number;
  lineHeight: number;
  masteryMap: Record<string, number>;
  query: string;
  onVersePress: (surah: number, verse: number) => void;
  onVerseLongPress: (surah: number, verse: number) => void;
}) {
  const page = getPage(pageNumber);
  const surah = SURAH_BY_NUM.get(page.surahNumber)!;
  const body = page.entries.map(e => {
    if (e.type === "surah_header") return <SurahBanner key={e.key} surahNumber={e.surahNumber} colors={colors} />;
    if (e.type === "marker") return <Marker key={e.key} label={e.label} strong={e.strong} colors={colors} />;
    return (
      <VerseRun
        key={e.key}
        entry={e}
        colors={colors}
        arabicFont={arabicFont}
        fontSize={fontSize}
        lineHeight={lineHeight}
        masteryMap={masteryMap}
        query={query}
        notes={notes}
        onVersePress={onVersePress}
        onVerseLongPress={onVerseLongPress}
      />
    );
  });
  return (
    <View
      style={[
        pgStyles.page,
        { backgroundColor: colors.bgCard, borderColor: colors.border },
        scrollable && { flex: 1 },
      ]}
    >
      <View style={[pgStyles.top, { borderBottomColor: colors.border }]}>
        <Text style={[pgStyles.topText, { color: colors.textSecondary }]}>{surah.nameArabic}</Text>
        <Pressable onPress={() => onToggleMark(pageNumber)} hitSlop={10} accessibilityRole="button" accessibilityLabel={marked ? "إزالة علامة الصفحة" : "وضع علامة على الصفحة"}>
          <Ionicons name={marked ? "bookmark" : "bookmark-outline"} size={18} color={marked ? colors.gold : colors.textMuted} />
        </Pressable>
        <Text style={[pgStyles.topText, { color: colors.textSecondary }]}>الجزء {page.juz}</Text>
      </View>
      {scrollable ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={pgStyles.body} showsVerticalScrollIndicator={false}>
          {body}
        </ScrollView>
      ) : (
        <View style={pgStyles.body}>{body}</View>
      )}
      <View style={[pgStyles.foot, { borderTopColor: colors.border }]}>
        <Text style={[pgStyles.pageNo, { color: colors.gold }]}>{pageNumber}</Text>
      </View>
    </View>
  );
}

const pgStyles = StyleSheet.create({
  page: { borderWidth: 1, borderRadius: 6, overflow: "hidden" },
  top: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 6, borderBottomWidth: 1 },
  topText: { fontSize: 12 },
  body: { paddingHorizontal: 16, paddingVertical: 8 },
  foot: { alignItems: "center", paddingVertical: 6, borderTopWidth: 1 },
  pageNo: { fontSize: 14, fontWeight: "700" },
});

// ── Screen ───────────────────────────────────────────────────────────────────

export default function MushafScreen() {
  const insets = useSafeAreaInsets();
  const { colors, arabicFontFamily, arabicFont: arabicFontKey, arabicFontSize, lineSpacingValue } = useSettings();
  const { masteryMap } = useMastery();
  const { map: notes } = useAnnotations();
  const topPadding = useTopPadding();
  const paper = useSurface();
  const { width, height } = useWindowDimensions();
  const sideBySide = width > height && width >= 700;
  const bottomPadding = Platform.OS === "web" ? Math.max(insets.bottom, 12) : Math.max(insets.bottom, 8);

  const [spread, setSpread] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [marks, setMarks] = useState<number[]>([]);
  const [marksVisible, setMarksVisible] = useState(false);
  const [tafsirVerse, setTafsirVerse] = useState<{ surahNum: number; verseNum: number } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchActive, setSearchActive] = useState(false);
  const [jumpVisible, setJumpVisible] = useState(false);
  const [matchPages, setMatchPages] = useState<number[]>([]);
  const [currentMatchIdx, setCurrentMatchIdx] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const searchInputRef = useRef<TextInput>(null);
  const ready = useRef(false);

  const fontSize = arabicFontSize * getFontSizeMultiplier(arabicFontKey) * (sideBySide ? 0.9 : 1) * zoom;
  const lineHeight = fontSize * lineSpacingValue * 1.6;
  const query = stripDiacritics(searchQuery.trim());

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    toastOpacity.setValue(1);
    Animated.timing(toastOpacity, { toValue: 0, duration: 2500, delay: 1000, useNativeDriver: true }).start(() => setToast(null));
  }, [toastOpacity]);

  const goToPage = useCallback((page: number) => {
    const p = Math.min(Math.max(page, 1), TOTAL_PAGES);
    setSpread(Math.floor((p - 1) / 2));
  }, []);

  const step = useCallback((dir: 1 | -1) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSpread(s => Math.min(Math.max(s + dir, 0), TOTAL_SPREADS - 1));
  }, []);

  useEffect(() => {
    AsyncStorage.multiGet([MUSHAF_ZOOM_KEY, PAGE_MARKS_KEY]).then(([[, z], [, m]]) => {
      const zn = Number(z);
      if (zn >= 0.7 && zn <= 1.8) setZoom(zn);
      try { const arr = m ? JSON.parse(m) : []; if (Array.isArray(arr)) setMarks(arr.filter((n) => Number.isInteger(n))); } catch {}
    }).catch(() => {});
  }, []);

  const changeZoom = useCallback((delta: number) => {
    setZoom((z) => {
      const next = Math.round(Math.min(1.8, Math.max(0.7, z + delta)) * 10) / 10;
      AsyncStorage.setItem(MUSHAF_ZOOM_KEY, String(next)).catch(() => {});
      return next;
    });
  }, []);

  const toggleMark = useCallback((page: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setMarks((cur) => {
      const next = cur.includes(page) ? cur.filter((p) => p !== page) : [...cur, page].sort((a, b) => a - b);
      AsyncStorage.setItem(PAGE_MARKS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  // Restore the last position, or open the target chosen elsewhere in the app (search, home...).
  const restored = useRef(false);
  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const jump = await AsyncStorage.getItem(MUSHAF_JUMP_TARGET);
          if (jump) {
            await AsyncStorage.removeItem(MUSHAF_JUMP_TARGET);
            const { type, num } = JSON.parse(jump);
            if (type === "surah") goToPage(pageOf(num, 1));
            else if (type === "page") goToPage(num);
            else if (type === "juz") goToPage(pageOf(HIZB_START[(num - 1) * 2].surah, HIZB_START[(num - 1) * 2].verse));
            else if (type === "hizb") goToPage(pageOf(HIZB_START[num - 1].surah, HIZB_START[num - 1].verse));
            showToast(`الانتقال إلى ${type === "surah" ? "سورة" : type === "page" ? "صفحة" : type === "juz" ? "جزء" : "حزب"} ${num}`);
          } else if (!restored.current) {
            const stored = await AsyncStorage.getItem(MUSHAF_POS_KEY);
            const saved = stored ? JSON.parse(stored) : null;
            if (saved && typeof saved.spread === "number") {
              setSpread(Math.min(Math.max(saved.spread, 0), TOTAL_SPREADS - 1));
            }
          }
        } catch {}
        restored.current = true;
        ready.current = true;
      })();
    }, [goToPage, showToast]),
  );

  useEffect(() => {
    if (!ready.current) return;
    AsyncStorage.setItem(MUSHAF_POS_KEY, JSON.stringify({ spread })).catch(() => {});
  }, [spread]);

  // Search: references (2:255, صفحة 50, سورة الكهف) jump straight there; text searches list every page holding it.
  useEffect(() => {
    if (!query) {
      setMatchPages([]);
      setCurrentMatchIdx(0);
      return;
    }
    const ref = parseRef(searchQuery);
    if (ref) {
      setMatchPages([]);
      if (ref.type === "verse") goToPage(pageOf(ref.surah, ref.verse));
      else if (ref.type === "surah") goToPage(pageOf(ref.surah, 1));
      else if (ref.type === "page") goToPage(ref.page);
      else if (ref.type === "juz") goToPage(pageOf(HIZB_START[(ref.juz - 1) * 2].surah, HIZB_START[(ref.juz - 1) * 2].verse));
      else goToPage(pageOf(HIZB_START[ref.hizb - 1].surah, HIZB_START[ref.hizb - 1].verse));
      return;
    }
    const pages = [...new Set(searchVerses(searchQuery).map((h) => pageOf(h.surahNumber, h.verseNumber)))];
    setMatchPages(pages);
    setCurrentMatchIdx(0);
    if (pages.length > 0) goToPage(pages[0]);
  }, [query, searchQuery, goToPage]);

  const goToMatch = useCallback((dir: 1 | -1) => {
    if (matchPages.length === 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const next = (currentMatchIdx + dir + matchPages.length) % matchPages.length;
    setCurrentMatchIdx(next);
    goToPage(matchPages[next]);
  }, [matchPages, currentMatchIdx, goToPage]);

  const jumpToSurah = useCallback((n: number) => goToPage(pageOf(n, 1)), [goToPage]);
  const jumpToJuz = useCallback((n: number) => {
    const h = HIZB_START[(n - 1) * 2];
    goToPage(pageOf(h.surah, h.verse));
  }, [goToPage]);
  const jumpToHizb = useCallback((n: number) => {
    const h = HIZB_START[n - 1];
    goToPage(pageOf(h.surah, h.verse));
  }, [goToPage]);

  const handleVerseAction = useCallback((surahNumber: number, verseNumber: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      `${SURAH_BY_NUM.get(surahNumber)?.nameArabic ?? ""} — آية ${verseNumber}`,
      undefined,
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: "فتح في السورة",
          onPress: () => router.push({ pathname: "/surah/[id]", params: { id: String(surahNumber), verse: String(verseNumber) } }),
        },
      ],
    );
  }, []);

  const onVersePress = useCallback((surahNum: number, verseNum: number) => setTafsirVerse({ surahNum, verseNum }), []);

  // Swipe to turn the page. In a right-to-left book, dragging right goes forward.
  const stepRef = useRef(step);
  stepRef.current = step;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 28 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderRelease: (_e, g) => {
          if (Math.abs(g.dx) > 60) stepRef.current(g.dx > 0 ? 1 : -1);
        },
      }),
    [],
  );

  const firstPage = spread * 2 + 1;
  const pages = [firstPage, firstPage + 1].filter(p => p <= TOTAL_PAGES);
  const searchMatchLabel = matchPages.length === 0 ? "لا نتائج" : `${currentMatchIdx + 1} / ${matchPages.length}`;

  const highlightQuery = query && !parseRef(searchQuery) ? searchQuery.trim() : "";
  const pageEl = (p: number, scrollable: boolean) => (
    <MushafPage
      key={p}
      pageNumber={p}
      scrollable={scrollable}
      colors={colors}
      arabicFont={arabicFontFamily}
      fontSize={fontSize}
      lineHeight={lineHeight}
      masteryMap={masteryMap}
      query={highlightQuery}
      notes={notes}
      marked={marks.includes(p)}
      onToggleMark={toggleMark}
      onVersePress={onVersePress}
      onVerseLongPress={handleVerseAction}
    />
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.bgDark, paddingTop: topPadding }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        {searchActive ? (
          <View style={[styles.searchRow, { backgroundColor: colors.bgCard, borderColor: colors.border }]}>
            <Pressable onPress={() => { setSearchActive(false); setSearchQuery(""); }} hitSlop={8}>
              <Ionicons name="close" size={20} color={colors.textMuted} />
            </Pressable>
            <TextInput
              ref={searchInputRef}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="ابحث في القرآن..."
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.textPrimary }]}
              textAlign="right"
              autoFocus
              returnKeyType="search"
            />
            {matchPages.length > 0 && (
              <View style={styles.matchNav}>
                <Text style={[styles.matchCount, { color: colors.textSecondary }]}>{searchMatchLabel}</Text>
                <Pressable onPress={() => goToMatch(-1)} hitSlop={8} style={styles.matchBtn}>
                  <Ionicons name="chevron-up" size={18} color={colors.gold} />
                </Pressable>
                <Pressable onPress={() => goToMatch(1)} hitSlop={8} style={styles.matchBtn}>
                  <Ionicons name="chevron-down" size={18} color={colors.gold} />
                </Pressable>
              </View>
            )}
            {searchQuery.length > 0 && matchPages.length === 0 && (
              <Text style={[styles.matchCount, { color: colors.textMuted }]}>لا نتائج</Text>
            )}
          </View>
        ) : (
          <View style={styles.headerMain}>
            <View style={styles.headerLeft}>
              <Pressable onPress={() => setJumpVisible(true)} style={[styles.jumpBtn, paper.surface("soft")]} hitSlop={8}>
                <Ionicons name="navigate-outline" size={18} color={colors.gold} />
                <Text style={[styles.jumpBtnText, { color: colors.gold }]}>انتقل</Text>
              </Pressable>
            </View>
            <View style={styles.headerCenter}>
              <Text style={[styles.title, { color: colors.gold }]}>المصحف الكريم</Text>
            </View>
            <View style={styles.headerRight}>
              <Pressable onPress={() => changeZoom(-0.1)} hitSlop={6} accessibilityRole="button" accessibilityLabel="تصغير الخط" style={styles.zoomBtn}>
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>أ-</Text>
              </Pressable>
              <Pressable onPress={() => changeZoom(0.1)} hitSlop={6} accessibilityRole="button" accessibilityLabel="تكبير الخط" style={styles.zoomBtn}>
                <Text style={{ color: colors.textSecondary, fontSize: 17 }}>أ+</Text>
              </Pressable>
              <Pressable onPress={() => setMarksVisible(true)} hitSlop={6} accessibilityRole="button" accessibilityLabel="علامات الصفحات" style={styles.zoomBtn}>
                <Ionicons name="bookmarks-outline" size={18} color={marks.length ? colors.gold : colors.textSecondary} />
              </Pressable>
              <Pressable
                onPress={() => { setSearchActive(true); setTimeout(() => searchInputRef.current?.focus(), 100); }}
                style={[styles.iconBtn, { backgroundColor: colors.bgCard, borderColor: colors.border }]}
                hitSlop={8}
              >
                <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
          </View>
        )}
      </View>

      <View style={styles.spreadArea} {...pan.panHandlers}>
        {sideBySide ? (
          // Two pages side by side. Page 1 (odd) sits on the right, like a printed mushaf.
          <View key={spread} style={styles.spreadRow}>
            {pages.map(p => pageEl(p, true))}
          </View>
        ) : (
          <ScrollView
            key={spread}
            contentContainerStyle={styles.spreadColumn}
            showsVerticalScrollIndicator={false}
          >
            {pages.map(p => pageEl(p, false))}
          </ScrollView>
        )}
      </View>

      <View style={[styles.pager, { borderTopColor: colors.border, paddingBottom: bottomPadding }]}>
        <Pressable
          onPress={() => step(-1)}
          disabled={spread === 0}
          accessibilityRole="button"
          accessibilityLabel="الصفحتان السابقتان"
          style={[styles.pagerBtn, { borderColor: colors.border, opacity: spread === 0 ? 0.35 : 1 }]}
        >
          <Ionicons name="chevron-forward" size={20} color={colors.gold} />
          <Text style={[styles.pagerBtnText, { color: colors.gold }]}>السابق</Text>
        </Pressable>
        <Text style={[styles.pagerInfo, { color: colors.textSecondary }]}>
          {pages.length === 2 ? `${pages[0]} – ${pages[1]}` : pages[0]} / {TOTAL_PAGES}
        </Text>
        <Pressable
          onPress={() => step(1)}
          disabled={spread === TOTAL_SPREADS - 1}
          accessibilityRole="button"
          accessibilityLabel="الصفحتان التاليتان"
          style={[styles.pagerBtn, { borderColor: colors.border, opacity: spread === TOTAL_SPREADS - 1 ? 0.35 : 1 }]}
        >
          <Text style={[styles.pagerBtnText, { color: colors.gold }]}>التالي</Text>
          <Ionicons name="chevron-back" size={20} color={colors.gold} />
        </Pressable>
      </View>

      {toast && (
        <Animated.View style={[styles.toast, { backgroundColor: colors.bgCard, borderColor: colors.border, opacity: toastOpacity }]}>
          <Text style={[styles.toastText, { color: colors.textPrimary }]}>{toast}</Text>
        </Animated.View>
      )}

      <Modal visible={marksVisible} transparent animationType="fade" onRequestClose={() => setMarksVisible(false)}>
        <Pressable style={styles.marksOverlay} onPress={() => setMarksVisible(false)}>
          <Pressable style={[styles.marksSheet, { backgroundColor: colors.bgCard, borderColor: colors.border }]} onPress={() => {}}>
            <Text style={{ color: colors.gold, fontSize: 16, fontWeight: "700", textAlign: "center", marginBottom: 8 }}>علامات الصفحات</Text>
            {marks.length === 0 ? (
              <Text style={{ color: colors.textMuted, textAlign: "center", lineHeight: 24 }}>اضغط على أيقونة العلامة أعلى أي صفحة لتعليمها والعودة إليها لاحقًا.</Text>
            ) : (
              <ScrollView style={{ maxHeight: 360 }}>
                {marks.map((pg) => (
                  <Pressable
                    key={pg}
                    onPress={() => { goToPage(pg); setMarksVisible(false); }}
                    onLongPress={() => toggleMark(pg)}
                    style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }}
                  >
                    <Text style={{ color: colors.textPrimary, fontSize: 16 }}>{SURAH_BY_NUM.get(getPage(pg).surahNumber)?.nameArabic}</Text>
                    <Text style={{ color: colors.gold, fontSize: 16, fontWeight: "700" }}>ص {pg}</Text>
                  </Pressable>
                ))}
                <Text style={{ color: colors.textMuted, textAlign: "center", fontSize: 12, marginTop: 8 }}>اضغط مطولًا لإزالة علامة</Text>
              </ScrollView>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      <TafsirSheet verse={tafsirVerse} onClose={() => setTafsirVerse(null)} />
      <JumpModal
        visible={jumpVisible}
        onClose={() => setJumpVisible(false)}
        onSelectSurah={jumpToSurah}
        onSelectJuz={jumpToJuz}
        onSelectHizb={jumpToHizb}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  headerMain: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 40,
  },
  headerLeft: { flex: 1, alignItems: "flex-start" },
  headerCenter: { flex: 2, alignItems: "center" },
  headerRight: { flex: 2, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 6 },
  zoomBtn: { paddingHorizontal: 6, paddingVertical: 4 },
  title: { fontSize: 16, fontWeight: "700" as const },
  iconBtn: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 7,
  },
  jumpBtn: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
  },
  jumpBtnText: { fontSize: 13, fontWeight: "600" as const },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    height: 42,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    textAlign: "auto",
    paddingVertical: 0,
  },
  matchNav: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  matchCount: { fontSize: 12, minWidth: 50, textAlign: "center" },
  matchBtn: { padding: 2 },
  marksOverlay: { flex: 1, backgroundColor: "#000A", justifyContent: "center", padding: 24 },
  marksSheet: { borderRadius: 12, borderWidth: 1, padding: 16 },
  spreadArea: { flex: 1 },
  spreadRow: { flex: 1, flexDirection: "row", gap: 12, padding: 12 },
  spreadColumn: { gap: 12, padding: 12 },
  pager: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  pagerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    height: 40,
  },
  pagerBtnText: { fontSize: 14, fontWeight: "600" },
  pagerInfo: { fontSize: 14, fontWeight: "600" },
  toast: {
    position: "absolute",
    bottom: 110,
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  toastText: { fontSize: 13, fontWeight: "500" as const },
});
