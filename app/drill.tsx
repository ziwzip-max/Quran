import React, { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { ScreenHeader } from "@/components/ScreenHeader";
import { EmptyAction } from "@/components/EmptyAction";
import { useSettings } from "@/contexts/SettingsContext";
import { useMastery, type MasteryLevel } from "@/contexts/MasteryContext";
import { useSurface } from "@/utils/useSurface";
import { useStored } from "@/utils/useStored";
import { SURAHS } from "@/constants/quranData";
import { levelAfterReview, reviewTimeAfter, type ReviewRating } from "@/utils/srs";
import { VERSE_REVIEWS_KEY, dueVerseCount, promptLength, vkey, weakestFirst, type DrillVerse } from "@/utils/verseDrill";
import { FadeMode, NeighbourMode, OrderMode, SurahMode } from "@/components/QuizModes";
import { router, useLocalSearchParams } from "expo-router";
import { checkContinuation, similarVerses } from "@/utils/mutashabihat";
import { TOTAL_PAGES, pageOf, versesOfPage } from "@/utils/pages";

const surahName = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");
const textOf = (v: DrillVerse) => SURAHS[v.surah - 1].verses[v.verse - 1].text.trim();
const versesCount = (s: number) => SURAHS[s - 1].versesCount;

const RATINGS: { key: ReviewRating; label: string }[] = [
  { key: "forgot", label: "نسيت" },
  { key: "hard", label: "صعبة" },
  { key: "good", label: "جيدة" },
];

function Ratings({ onRate }: { onRate: (r: ReviewRating) => void }) {
  const { colors } = useSettings();
  const tint: Record<ReviewRating, string> = { forgot: colors.error, hard: colors.gold, good: colors.success };
  return (
    <View style={styles.ratings}>
      {RATINGS.map((r) => (
        <Pressable key={r.key} onPress={() => onRate(r.key)} accessibilityRole="button" style={[styles.rate, { borderColor: tint[r.key], backgroundColor: tint[r.key] + "1A" }]}>
          <Text style={{ color: tint[r.key], fontSize: 15, fontWeight: "700" }}>{r.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** «Continue the verse»: the first words are shown, the rest is recited or typed from memory. */
function ContinueMode() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const { masteryMap, getMastery, setMastery, recordDailyReview, isLoaded } = useMastery();
  const [verseReviews, setVerseReviews, reviewsLoaded] = useStored<Record<string, number>>(VERSE_REVIEWS_KEY, {});
  const [queue, setQueue] = useState<DrillVerse[] | null>(null);
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState("");
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (queue || !isLoaded || !reviewsLoaded) return;
    setQueue(weakestFirst(masteryMap, verseReviews).slice(0, 30));
  }, [queue, isLoaded, reviewsLoaded, masteryMap, verseReviews]);

  const cur = queue?.[i];
  const words = useMemo(() => (cur ? textOf(cur).split(/\s+/u) : []), [cur]);
  const shown = promptLength(words.length);
  const similar = useMemo(() => (cur && revealed ? similarVerses(cur.surah, cur.verse, 3) : []), [cur, revealed]);
  const checked = useMemo(() => (revealed && typed.trim() ? checkContinuation(words.slice(shown), typed) : null), [revealed, typed, words, shown]);

  if (!queue) return null;
  if (queue.length === 0) {
    return (
      <View style={[styles.card, paper.surface("soft"), { alignItems: "center" }]}>
        <Ionicons name="school-outline" size={40} color={colors.gold} />
        <Text style={[styles.title, { color: colors.textPrimary }]}>لا توجد آيات محفوظة بعد</Text>
        <Text style={[styles.small, { color: colors.textSecondary, textAlign: "center" }]}>
          علّم الآيات التي تحفظها (مستوى 1 فأكثر) لتظهر هنا، الأضعف أولاً.
        </Text>
        <EmptyAction />
      </View>
    );
  }
  if (!cur) {
    return (
      <View style={[styles.card, paper.surface("soft"), { alignItems: "center" }]}>
        <Ionicons name="checkmark-done-circle" size={48} color={colors.success} />
        <Text style={[styles.title, { color: colors.textPrimary }]}>انتهت الجولة ({queue.length} آية)</Text>
        <Pressable onPress={() => { setQueue(null); setI(0); }} style={[styles.btn, { borderColor: colors.gold }]}>
          <Text style={{ color: colors.gold }}>جولة جديدة</Text>
        </Pressable>
      </View>
    );
  }

  const rate = (r: ReviewRating) => {
    setMastery(cur.surah, cur.verse, levelAfterReview(getMastery(cur.surah, cur.verse), r) as MasteryLevel);
    setVerseReviews((prev) => ({ ...prev, [vkey(cur)]: reviewTimeAfter(r) }));
    recordDailyReview(1);
    Haptics.selectionAsync().catch(() => {});
    setTyped("");
    setRevealed(false);
    setI(i + 1);
  };

  const prev = cur.verse > 1 ? textOf({ surah: cur.surah, verse: cur.verse - 1 }) : null;

  return (
    <View style={{ gap: 12 }}>
      <Text style={[styles.small, { color: colors.textMuted }]}>
        {i + 1} / {queue.length} • المستوى الحالي {getMastery(cur.surah, cur.verse)} • {surahName(cur.surah)} {cur.verse}
      </Text>
      <View style={[styles.card, paper.surface("strong")]}>
        {prev && (
          <Text style={[styles.prev, { color: colors.textMuted, fontFamily: arabicFontFamily }]} numberOfLines={2}>
            {prev}
          </Text>
        )}
        <Text style={[styles.arabic, { color: colors.textPrimary, fontFamily: arabicFontFamily }]}>
          {revealed && !checked ? words.join(" ") : words.slice(0, shown).join(" ") + " …"}
        </Text>
        {checked && (
          <Text style={[styles.arabic, { fontFamily: arabicFontFamily }]}>
            {checked.map((w, k) => (
              <Text key={k} style={{ color: w.ok ? colors.success : colors.error }}>{w.word + " "}</Text>
            ))}
          </Text>
        )}
      </View>
      {!revealed ? (
        <>
          <TextInput
            value={typed}
            onChangeText={setTyped}
            placeholder="اكتب تتمة الآية (اختياري) أو اقرأها غيبًا"
            placeholderTextColor={colors.textMuted}
            multiline
            style={[styles.input, { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.bgCard }]}
            textAlign="right"
          />
          <Pressable onPress={() => setRevealed(true)} style={[styles.btn, { borderColor: colors.gold, backgroundColor: colors.gold + "1A" }]} accessibilityRole="button">
            <Text style={{ color: colors.gold, fontSize: 16 }}>{typed.trim() ? "تحقّق" : "إظهار الآية"}</Text>
          </Pressable>
        </>
      ) : (
        <>
          {checked && (
            <Text style={[styles.small, { color: colors.textSecondary }]}>
              {checked.filter((w) => w.ok).length} / {checked.length} كلمة صحيحة في موضعها
            </Text>
          )}
          {similar.length > 0 && (
            <View style={[styles.card, { borderColor: colors.gold, borderWidth: 1, backgroundColor: colors.gold + "10" }]}>
              <Text style={[styles.small, { color: colors.gold, fontWeight: "700" }]}>⚠ آيات متشابهة، انتبه للفروق (بالأحمر):</Text>
              {similar.map((s) => (
                <View key={`${s.surah}:${s.verse}`} style={{ gap: 2 }}>
                  <Text style={[styles.small, { color: colors.textSecondary }]}>{surahName(s.surah)} {s.verse}</Text>
                  <Text style={[styles.simText, { fontFamily: arabicFontFamily }]}>
                    {s.words.map((w, k) => (
                      <Text key={k} style={{ color: w.differs ? colors.error : colors.textPrimary }}>{w.text + " "}</Text>
                    ))}
                  </Text>
                </View>
              ))}
            </View>
          )}
          <Ratings onRate={rate} />
        </>
      )}
    </View>
  );
}

/** Page test: a whole mushaf page hidden, revealed verse by verse, then rated. */
function PageMode() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const { masteryMap, getMastery, setMastery, recordDailyReview } = useMastery();
  const [, setVerseReviews] = useStored<Record<string, number>>(VERSE_REVIEWS_KEY, {});
  const learntPages = useMemo(() => {
    const set = new Set<number>();
    for (const [k, lvl] of Object.entries(masteryMap)) {
      if (lvl < 1) continue;
      const [s, v] = k.split(":").map(Number);
      set.add(pageOf(s, v));
    }
    return [...set].sort((a, b) => a - b);
  }, [masteryMap]);
  const [page, setPage] = useState<number>(() => learntPages[0] ?? 582);
  const [shown, setShown] = useState<Set<string>>(new Set());
  const verses = useMemo(() => versesOfPage(page, versesCount), [page]);
  const [done, setDone] = useState<ReviewRating | null>(null);

  const go = (p: number) => {
    setPage(Math.max(1, Math.min(TOTAL_PAGES, p)));
    setShown(new Set());
    setDone(null);
  };

  const rate = (r: ReviewRating) => {
    const t = reviewTimeAfter(r);
    const patch: Record<string, number> = {};
    for (const v of verses) {
      setMastery(v.surah, v.verse, levelAfterReview(getMastery(v.surah, v.verse), r) as MasteryLevel);
      patch[vkey(v)] = t;
    }
    setVerseReviews((prev) => ({ ...prev, ...patch }));
    recordDailyReview(verses.length);
    setDone(r);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.pageNav}>
        <Pressable onPress={() => go(page - 1)} hitSlop={10} accessibilityLabel="الصفحة السابقة">
          <Ionicons name="chevron-forward" size={24} color={colors.gold} />
        </Pressable>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          صفحة {page} • {surahName(verses[0].surah)}
        </Text>
        <Pressable onPress={() => go(page + 1)} hitSlop={10} accessibilityLabel="الصفحة التالية">
          <Ionicons name="chevron-back" size={24} color={colors.gold} />
        </Pressable>
      </View>
      {learntPages.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {learntPages.map((p) => (
            <Pressable key={p} onPress={() => go(p)} style={[styles.chip, { borderColor: p === page ? colors.gold : colors.border }]}>
              <Text style={{ color: p === page ? colors.gold : colors.textSecondary, fontSize: 13 }}>{p}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      <Text style={[styles.small, { color: colors.textMuted }]}>اقرأ الصفحة غيبًا، واضغط على كل آية لكشفها بعد قراءتها.</Text>
      <View style={[styles.card, paper.surface("strong")]}>
        {verses.map((v) => {
          const k = vkey(v);
          const open = shown.has(k);
          return (
            <Pressable
              key={k}
              onPress={() => setShown((s) => new Set(s).add(k))}
              accessibilityRole="button"
              accessibilityLabel={open ? textOf(v) : `اكشف الآية ${v.verse}`}
              style={[styles.pageVerse, { borderBottomColor: colors.border }]}
            >
              {open ? (
                <Text style={[styles.arabicSm, { color: colors.textPrimary, fontFamily: arabicFontFamily }]}>
                  {v.verse === 1 && <Text style={{ color: colors.gold }}>{surahName(v.surah) + " — "}</Text>}
                  {textOf(v)} ﴿{v.verse}﴾
                </Text>
              ) : (
                <View style={[styles.hiddenBar, { backgroundColor: colors.border }]}>
                  <Text style={[styles.small, { color: colors.textMuted }]}>الآية {v.verse}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
      <Pressable onPress={() => setShown(new Set(verses.map(vkey)))} style={[styles.btn, { borderColor: colors.border }]}>
        <Text style={{ color: colors.textSecondary }}>كشف الصفحة كاملة</Text>
      </Pressable>
      {done ? (
        <Pressable onPress={() => go(page + 1)} style={[styles.btn, { borderColor: colors.success }]}>
          <Text style={{ color: colors.success }}>تم الحفظ ({RATINGS.find((r) => r.key === done)?.label}) — الصفحة التالية</Text>
        </Pressable>
      ) : (
        <Ratings onRate={rate} />
      )}
    </View>
  );
}

const MODES = [
  ["continue", "أكمل الآية"],
  ["neighbour", "قبلها وبعدها"],
  ["surah", "أيّ سورة؟"],
  ["order", "رتّب الكلمات"],
  ["fade", "إخفاء تدريجي"],
  ["page", "اختبار صفحة"],
] as const;
type Mode = (typeof MODES)[number][0];

export default function DrillScreen() {
  const { colors } = useSettings();
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<Mode>(() => (MODES.some(([k]) => k === params.mode) ? (params.mode as Mode) : "continue"));
  const { masteryMap } = useMastery();
  const [verseReviews] = useStored<Record<string, number>>(VERSE_REVIEWS_KEY, {});
  const due = dueVerseCount(masteryMap, verseReviews);
  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader
        title="التسميع"
        titleFont="IBMPlexSansArabic_400Regular"
        titleSize={18}
        right={
          <Pressable onPress={() => router.push("/sessions")} hitSlop={8} accessibilityRole="button" accessibilityLabel="جلسات التسميع">
            <Ionicons name="people-outline" size={22} color={colors.textSecondary} />
          </Pressable>
        }
      />
      {due > 0 && (
        <Pressable onPress={() => setMode("continue")} style={[styles.dueBar, { backgroundColor: colors.gold + "18" }]} accessibilityRole="button">
          <Ionicons name="alarm-outline" size={16} color={colors.gold} />
          <Text style={{ color: colors.gold, fontSize: 13 }}>{due} آية مستحقة للمراجعة اليوم</Text>
        </Pressable>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsScroll} contentContainerStyle={styles.tabs}>
        {MODES.map(([k, label]) => (
          <Pressable
            key={k}
            onPress={() => setMode(k)}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === k }}
            style={[styles.chip, { borderColor: mode === k ? colors.gold : colors.border, backgroundColor: mode === k ? colors.gold + "22" : "transparent" }]}
          >
            <Text style={{ color: mode === k ? colors.gold : colors.textSecondary }}>{label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {mode === "continue" && <ContinueMode />}
        {mode === "page" && <PageMode />}
        {mode === "neighbour" && <NeighbourMode />}
        {mode === "surah" && <SurahMode />}
        {mode === "order" && <OrderMode />}
        {mode === "fade" && <FadeMode />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tabs: { flexDirection: "row", gap: 8, paddingHorizontal: 12, paddingVertical: 8, alignItems: "center" },
  tabsScroll: { flexGrow: 0, flexShrink: 0, minHeight: 52 },
  dueBar: { flexDirection: "row", alignItems: "center", gap: 6, marginHorizontal: 12, marginTop: 8, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  content: { padding: 12, paddingBottom: 80 },
  card: { borderRadius: 10, padding: 14, gap: 10 },
  title: { fontSize: 16, fontWeight: "700", textAlign: "center" },
  small: { fontSize: 12, textAlign: "auto" },
  prev: { fontSize: 17, lineHeight: 32, textAlign: "auto", writingDirection: "rtl" },
  arabic: { fontSize: 24, lineHeight: 46, textAlign: "auto", writingDirection: "rtl" },
  arabicSm: { fontSize: 20, lineHeight: 40, textAlign: "auto", writingDirection: "rtl" },
  simText: { fontSize: 18, lineHeight: 34, textAlign: "auto", writingDirection: "rtl" },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, minHeight: 70, fontSize: 18, fontFamily: Platform.OS === "web" ? undefined : "NotoNaskhArabic_400Regular" },
  btn: { borderWidth: 1, borderRadius: 10, paddingVertical: 12, alignItems: "center" },
  ratings: { flexDirection: "row", gap: 8 },
  rate: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 12, alignItems: "center" },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 7 },
  pageNav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  pageVerse: { paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  hiddenBar: { height: 30, borderRadius: 6, justifyContent: "center", paddingHorizontal: 10 },
});
