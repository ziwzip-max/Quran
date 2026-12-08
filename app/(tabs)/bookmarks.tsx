import React, { useState, useRef, useMemo, useEffect, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Pressable,
  Platform,
  Animated,
} from "react-native";
import { useFocusEffect, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSurface } from "@/utils/useSurface";
import { EmptyAction } from "@/components/EmptyAction";
import { useTopPadding } from "@/utils/layout";
import { dueBlocks, isDueForReview, REVIEW_THRESHOLD_L1 } from "@/utils/srs";
import { loadReviews, saveReviews } from "@/utils/reviews";
import { useSettings } from "@/contexts/SettingsContext";
import { useBookmarks, SurahGroup, VerseBlock } from "@/contexts/BookmarksContext";
import { useMastery } from "@/contexts/MasteryContext";
import { SURAHS } from "@/constants/quranData";
import { JumpModal } from "@/components/JumpModal";
import { countAyat } from "@/utils/arabicPlural";

const MUSHAF_JUMP_TARGET = "al_hifz_mushaf_jump_target";

export { isDueForReview, REVIEW_THRESHOLD_L1, REVIEW_THRESHOLD_L2, REVIEW_THRESHOLD_L3 } from "@/utils/srs";

function MasteryBreakdown({ counts, total, colors }: { counts: number[], total: number, colors: any }) {
  const ink = [colors.textMuted + "88", colors.gold + "66", colors.gold + "AA", colors.gold];
  const labels = ["غير مبدوء", "قيد الحفظ", "متوسط", "متقن"];
  return (
    <View style={statsStyles.breakdownContainer}>
      <View style={statsStyles.breakdownBar}>
        {counts.map((count, i) => {
          if (count === 0 && total > 0) return null;
          return (
            <View 
              key={i} 
              style={[
                statsStyles.breakdownSegment, 
                { flex: count, backgroundColor: ink[i] },
                i === 0 ? { borderTopLeftRadius: 6, borderBottomLeftRadius: 6 } : {},
                i === 3 ? { borderTopRightRadius: 6, borderBottomRightRadius: 6 } : {}
              ]} 
            />
          );
        })}
        {total === 0 && <View style={[statsStyles.breakdownSegment, { flex: 1, backgroundColor: colors.border, borderRadius: 6 }]} />}
      </View>
      <View style={statsStyles.breakdownLabels}>
        {labels.map((label, i) => (
          <View key={i} style={statsStyles.labelItem}>
            <View style={[statsStyles.labelDot, { backgroundColor: ink[i] }]} />
            <Text style={[statsStyles.labelText, { color: colors.textSecondary }]}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function StatsPanel({
  colors, totalVerses, masteryCounts, completeSurahs, streak,
}: {
  colors: ReturnType<typeof useSettings>["colors"];
  totalVerses: number; masteryCounts: number[];
  completeSurahs: number; streak: number;
}) {
  const [isCollapsed, setIsCollapsed] = useState(true);
  const animation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(animation, {
      toValue: isCollapsed ? 0 : 1,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [isCollapsed, animation]);

  const heightInterpolate = animation.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 220],
  });

  return (
    <View style={[statsStyles.panel, { backgroundColor: colors.bgCard, borderColor: colors.border }]}>
      <Pressable 
        onPress={() => setIsCollapsed(!isCollapsed)}
        style={statsStyles.panelHeader}
      >
        <View style={statsStyles.headerLeft}>
          <Ionicons name="stats-chart" size={18} color={colors.tealLight} />
          <Text style={[statsStyles.panelTitle, { color: colors.textPrimary }]}>الإحصائيات</Text>
        </View>
        <Ionicons 
          name={isCollapsed ? "chevron-down" : "chevron-up"} 
          size={18} 
          color={colors.textMuted} 
        />
      </Pressable>

      <Animated.View style={{ height: heightInterpolate, overflow: "hidden" }}>
        <View style={statsStyles.topRow}>
          <View style={statsStyles.statBlock}>
            <Text style={[statsStyles.statNum, { color: colors.textPrimary }]}>{totalVerses}</Text>
            <Text style={[statsStyles.statLabel, { color: colors.textMuted }]}>محفوظة</Text>
          </View>
          <View style={[statsStyles.divider, { backgroundColor: colors.border }]} />
          <View style={statsStyles.statBlock}>
            <Text style={[statsStyles.statNum, { color: colors.gold }]}>{streak}</Text>
            <Text style={[statsStyles.statLabel, { color: colors.textMuted }]}>يوم متواصل</Text>
          </View>
          <View style={[statsStyles.divider, { backgroundColor: colors.border }]} />
          <View style={statsStyles.statBlock}>
            <Text style={[statsStyles.statNum, { color: colors.gold }]}>{completeSurahs}</Text>
            <Text style={[statsStyles.statLabel, { color: colors.textMuted }]}>سورة كاملة</Text>
          </View>
        </View>

        <View style={[statsStyles.sectionDivider, { backgroundColor: colors.border }]} />
        
        <Text style={[statsStyles.sectionTitle, { color: colors.textPrimary }]}>مستوى الإتقان</Text>
        <MasteryBreakdown counts={masteryCounts} total={totalVerses} colors={colors} />
        
      </Animated.View>
    </View>
  );
}

const statsStyles = StyleSheet.create({
  panel: { borderRadius: 16, padding: 14, borderWidth: 1, marginHorizontal: 16, marginBottom: 14, overflow: "hidden" },
  panelHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  panelTitle: { fontFamily: "IBMPlexSansArabic_600SemiBold", fontSize: 16 },
  topRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10 },
  statBlock: { flex: 1, alignItems: "center", gap: 3 },
  statNum: { fontFamily: "IBMPlexSansArabic_700Bold", fontSize: 20 },
  statLabel: { fontFamily: "IBMPlexSansArabic_400Regular", fontSize: 11, textAlign: "center" },
  divider: { width: 1, height: 30, marginHorizontal: 4 },
  sectionDivider: { height: 1, marginVertical: 12, opacity: 0.5 },
  sectionTitle: { fontFamily: "IBMPlexSansArabic_600SemiBold", fontSize: 14, marginBottom: 10 },
  breakdownContainer: { gap: 10 },
  breakdownBar: { height: 12, flexDirection: "row", backgroundColor: "#f0f0f020", borderRadius: 6, overflow: "hidden" },
  breakdownSegment: { height: "100%" },
  breakdownLabels: { flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "center" },
  labelItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  labelDot: { width: 8, height: 8, borderRadius: 4 },
  labelText: { fontSize: 11, fontFamily: "IBMPlexSansArabic_400Regular" },
});


function BlockItem({
  block, onRemoveVerse, colors, arabicFont, reviews, onReview,
}: {
  block: VerseBlock;
  onRemoveVerse: (verseNumber: number) => void;
  colors: ReturnType<typeof useSettings>["colors"];
  arabicFont: string | undefined;
  reviews: Record<string, number>;
  onReview: (blockId: string) => void;
}) {
  const { getMastery, cycleMastery } = useMastery();

  const avgMastery = useMemo(() => {
    if (block.verses.length === 0) return 0;
    const total = block.verses.reduce((sum, v) => sum + getMastery(block.surahNumber, v.number), 0);
    return Math.round(total / block.verses.length);
  }, [block, getMastery]);

  const isDue = useMemo(() =>
    isDueForReview(block.id, reviews, avgMastery),
    [block.id, reviews, avgMastery]
  );

  const rangeLabel = block.startVerse === block.endVerse
    ? `الآية ${block.startVerse}`
    : `الآيات ${block.startVerse} – ${block.endVerse}`;

  return (
    <View style={[styles.blockItem, { backgroundColor: colors.bgSurface }]}>
      <View style={styles.blockHeader}>
        <View style={styles.blockHeaderLeft}>
          <Text style={[styles.blockRange, { color: colors.gold }]}>{rangeLabel}</Text>
          {isDue && (
            <View style={[styles.reviewBadge, { backgroundColor: colors.gold + "20", borderColor: colors.gold + "50" }]}>
              <Ionicons name="time-outline" size={12} color={colors.gold} />
              <Text style={[styles.reviewBadgeText, { color: colors.gold }]}>يستحق المراجعة</Text>
            </View>
          )}
        </View>
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push({ pathname: "/surah/[id]", params: { id: String(block.surahNumber), verse: String(block.startVerse) } });
          }}
          accessibilityRole="button"
          accessibilityLabel="فتح في السورة"
          style={styles.actionBtn}
        >
          <Ionicons name="book-outline" size={18} color={colors.tealLight} />
        </Pressable>
      </View>
      {block.verses.map((verse) => {
        const mastery = getMastery(block.surahNumber, verse.number);
        const dotColor = [colors.textMuted, colors.gold + "88", colors.gold + "CC", colors.gold][mastery];
        return (
          <View key={verse.number} style={styles.verseRow}>
            <Pressable
              onPress={() => {
                cycleMastery(block.surahNumber, verse.number);
                onReview(block.id);
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }}
              hitSlop={10}
              style={[styles.masteryDotBtn, { borderColor: dotColor, backgroundColor: dotColor + "25" }]}
            >
              <View style={[styles.masteryDot, { backgroundColor: dotColor }]} />
            </Pressable>
            <Text style={[styles.verseText, { color: colors.textPrimary }, arabicFont ? { fontFamily: arabicFont } : {}]}>
              {verse.text}
              {/* The verse number follows the last word, which saves a column. */}
              <Text
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  router.push({ pathname: "/surah/[id]", params: { id: String(block.surahNumber), verse: String(verse.number) } });
                }}
                style={{ color: colors.gold }}
              >
                {` ﴿${verse.number}﴾`}
              </Text>
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/**
 * The surah as a strip of its verses, written in ink as they are learned: empty paper for verses not
 * saved, pencil grey for new ones, then the accent colour getting denser with each mastery level.
 */
function InkStrip({ group, colors }: { group: SurahGroup; colors: ReturnType<typeof useSettings>["colors"] }) {
  const { getMastery } = useMastery();
  const total = SURAHS.find((x) => x.number === group.surahNumber)?.versesCount ?? 0;
  const runs = useMemo(() => {
    const level = new Map<number, number>();
    group.blocks.forEach((b) => b.verses.forEach((v) => level.set(v.number, getMastery(group.surahNumber, v.number))));
    const out: { color: string; n: number }[] = [];
    for (let i = 1; i <= total; i++) {
      const l = level.get(i);
      const color =
        l === undefined ? colors.border
        : l >= 3 ? colors.gold
        : l === 2 ? colors.gold + "AA"
        : l === 1 ? colors.gold + "66"
        : colors.textMuted + "66";
      const last = out[out.length - 1];
      if (last && last.color === color) last.n += 1;
      else out.push({ color, n: 1 });
    }
    return out;
  }, [group, total, getMastery, colors.border, colors.gold, colors.textMuted]);
  return (
    <View style={styles.inkStrip} accessibilityLabel={`${countAyat(group.totalVerses)} من ${total}`}>
      {runs.map((r, i) => (
        <View key={i} style={{ flexGrow: r.n, flexBasis: 0, backgroundColor: r.color }} />
      ))}
    </View>
  );
}

function SurahSection({
  group, onRemoveVerse, colors, arabicFont, reviews, onReview,
}: {
  group: SurahGroup;
  onRemoveVerse: (surahNumber: number, verseNumber: number) => void;
  colors: ReturnType<typeof useSettings>["colors"];
  arabicFont: string | undefined;
  reviews: Record<string, number>;
  onReview: (blockId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const rotation = useRef(new Animated.Value(0)).current;

  const hasDueBlocks = useMemo(() =>
    group.blocks.some((b) => {
      const lastReview = reviews[b.id];
      return lastReview === undefined
        ? true
        : Date.now() - lastReview > REVIEW_THRESHOLD_L1;
    }),
    [group.blocks, reviews]
  );

  const toggle = () => {
    Animated.timing(rotation, { toValue: expanded ? 0 : 1, duration: 200, useNativeDriver: true }).start();
    setExpanded(!expanded);
    if (!expanded) {
      group.blocks.forEach((b) => onReview(b.id));
    }
    Haptics.selectionAsync();
  };

  const rotateInterpolate = rotation.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "90deg"] });

  return (
    <View style={[styles.surahSection, { borderBottomColor: colors.border }]}>
      <Pressable onPress={toggle} style={styles.surahHeader}>
        <View style={styles.surahHeaderLeft}>
          <Text style={[styles.surahNumText, { color: colors.rubric }]}>{group.surahNumber}</Text>
          <Text style={[styles.surahArabicName, { color: colors.textPrimary }]}>{group.surahNameArabic}</Text>
          {hasDueBlocks && !expanded && (
            <Ionicons name="time-outline" size={14} color={colors.gold} />
          )}
        </View>
        <View style={styles.surahHeaderRight}>
          <Text style={[styles.countText, { color: colors.textSecondary }]}>{countAyat(group.totalVerses)}</Text>
          <Animated.View style={{ transform: [{ rotate: rotateInterpolate }] }}>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </Animated.View>
        </View>
      </Pressable>
      <InkStrip group={group} colors={colors} />

      {expanded && (
        <View style={[styles.blocksContainer, { borderTopColor: colors.border }]}>
          {group.blocks.map((block) => (
            <BlockItem
              key={block.id}
              block={block}
              onRemoveVerse={(vn) => onRemoveVerse(group.surahNumber, vn)}
              colors={colors}
              arabicFont={arabicFont}
              reviews={reviews}
              onReview={onReview}
            />
          ))}
        </View>
      )}
    </View>
  );
}

export default function BookmarksScreen() {
  const { surahGroups, toggleBookmark, isLoaded, blocks, bookmarks } = useBookmarks();
  const { colors, arabicFontFamily } = useSettings();
  const { masteryMap: mastery } = useMastery();
  const [reviews, setReviews] = useState<Record<string, number>>({});
  const [streak, setStreak] = useState(0);
  const [jumpVisible, setJumpVisible] = useState(false);

  const topPadding = useTopPadding();
  const paper = useSurface();
  const savedSurahNumbers = useMemo(() => surahGroups.map(g => g.surahNumber), [surahGroups]);

  const loadStats = useCallback(async () => {
    try {
      const streakStored = await AsyncStorage.getItem("al_hifz_streak");
      if (streakStored) {
        setStreak(parseInt(streakStored, 10) || 0);
      }
    } catch (e) {
      console.error("Failed to load stats", e);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    loadReviews().then(setReviews);
    loadStats();
  }, [loadStats]));

  // Blocks due for review, for the "review now" button.
  const dueCount = useMemo(() => dueBlocks(blocks, mastery, reviews).length, [blocks, reviews, mastery]);

  const markReviewed = useCallback((blockId: string) => {
    setReviews((prev) => {
      const updated = { ...prev, [blockId]: Date.now() };
      saveReviews(updated);
      return updated;
    });
  }, []);

  const navigateToMushaf = useCallback(async (type: "surah" | "juz" | "hizb", num: number) => {
    await AsyncStorage.setItem(MUSHAF_JUMP_TARGET, JSON.stringify({ type, num }));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push("/(tabs)/mushaf");
  }, []);

  const totalVerses = blocks.reduce((sum, b) => sum + b.verses.length, 0);

  const { masteryCounts, completeSurahs } = useMemo(() => {
    const counts = [0, 0, 0, 0]; // L0, L1, L2, L3
    for (const block of blocks) {
      for (const verse of block.verses) {
        const key = `${block.surahNumber}:${verse.number}`;
        const level = (mastery[key] ?? 0) as 0 | 1 | 2 | 3;
        counts[level]++;
      }
    }
    
    let complete = 0;
    for (const surah of SURAHS) {
      const allBookmarked = surah.verses.every((v) => bookmarks[`${surah.number}:${v.number}`]);
      if (allBookmarked && surah.verses.length > 0) complete++;
    }
    return { masteryCounts: counts, completeSurahs: complete };
  }, [blocks, mastery, bookmarks]);

  if (!isLoaded) {
    return (
      <View style={[styles.container, { backgroundColor: colors.bgDark, paddingTop: topPadding, justifyContent: "center" }]}>
        <Text style={[{ color: colors.textSecondary, textAlign: "center", fontFamily: "IBMPlexSansArabic_400Regular" }]}>جاري التحميل...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.bgDark, paddingTop: topPadding }]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={() => setJumpVisible(true)}
            style={[styles.jumpBtn, paper.surface("soft")]}
            hitSlop={8}
          >
            <Ionicons name="navigate-outline" size={18} color={colors.gold} />
            <Text style={[styles.jumpBtnText, { color: colors.gold }]}>انتقل</Text>
          </Pressable>
        </View>
        <View style={styles.headerCenter}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>الحفظ</Text>
        </View>
        <View style={styles.headerRight}>
          {dueCount > 0 && (
            <Pressable
              onPress={() => router.push("/review")}
              accessibilityRole="button"
              accessibilityLabel={`مراجعة ${dueCount} مقطع الآن`}
              style={[styles.jumpBtn, { backgroundColor: colors.gold, borderColor: colors.gold, alignSelf: "flex-end" }]}
            >
              <Ionicons name="school-outline" size={18} color={colors.bgCard} />
              <Text numberOfLines={1} style={[styles.jumpBtnText, { color: colors.bgCard }]}>راجع ({dueCount})</Text>
            </Pressable>
          )}
        </View>
      </View>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        {totalVerses > 0
          ? `${countAyat(totalVerses)} في ${surahGroups.length} سورة`
          : "لا توجد آيات محفوظة"}
      </Text>

      <View style={styles.shortcuts}>
        {([
          [{ pathname: "/great-verses", params: { cat: "للحفظ والتدبر" } }, "آيات للحفظ", "star-outline"],
          ["/plan", "خطة الحفظ", "map-outline"],
          ["/drill", "التسميع", "mic-outline"],
          ["/progress", "الأهداف", "flame-outline"],
          ["/khatma", "الختمة", "calendar-outline"],
          ["/notes", "ملاحظاتي", "create-outline"],
          ["/listen", "اختبار السماع", "headset-outline"],
          ["/playlists", "قائمة الاستماع", "list-outline"],
        ] as const).map(([path, label, icon]) => (
          <Pressable key={label} onPress={() => router.push(path)} accessibilityRole="button" style={[styles.shortcut, paper.surface("soft")]}>
            <Ionicons name={icon} size={16} color={colors.gold} />
            <Text style={{ color: colors.textPrimary, fontSize: 13 }}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {totalVerses > 0 && (
        <StatsPanel
          colors={colors}
          totalVerses={totalVerses}
          masteryCounts={masteryCounts}
          completeSurahs={completeSurahs}
          streak={streak}
        />
      )}

      <FlatList
        data={surahGroups}
        keyExtractor={(g) => String(g.surahNumber)}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.listContent, { paddingBottom: Platform.OS === "web" ? 34 : 120 }]}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <SurahSection
            group={item}
            onRemoveVerse={(surahNumber, verseNumber) => toggleBookmark(surahNumber, verseNumber)}
            colors={colors}
            arabicFont={arabicFontFamily}
            reviews={reviews}
            onReview={markReviewed}
          />
        )}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="bookmark-outline" size={52} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>لا توجد آيات محفوظة</Text>
            <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
              اضغط على علامة الحفظ عند قراءة أي سورة لإضافة الآيات إلى قائمة الحفظ.
            </Text>
            <EmptyAction label="اختر سورة للبدء" />
          </View>
        }
      />

      <JumpModal
        visible={jumpVisible}
        onClose={() => setJumpVisible(false)}
        onSelectSurah={(n) => navigateToMushaf("surah", n)}
        onSelectJuz={(n) => navigateToMushaf("juz", n)}
        onSelectHizb={(n) => navigateToMushaf("hizb", n)}
        filterSurahNumbers={savedSurahNumbers}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  shortcuts: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  shortcut: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  headerLeft: { flex: 1, alignItems: "flex-start" },
  headerCenter: { flex: 2, alignItems: "center" },
  headerRight: { flex: 1 },
  title: { fontSize: 26, fontFamily: "IBMPlexSansArabic_700Bold", textAlign: "center" },
  subtitle: { fontSize: 13, fontFamily: "IBMPlexSansArabic_400Regular", marginTop: 4, textAlign: "center" },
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
  listContent: { paddingHorizontal: 16 },
  surahSection: { borderBottomWidth: 1, paddingBottom: 10 },
  inkStrip: { flexDirection: "row", height: 6, marginHorizontal: 8, borderRadius: 3, overflow: "hidden" },
  surahHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 12, paddingHorizontal: 8 },
  surahHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  surahHeaderRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  surahNumText: { width: 34, fontFamily: "IBMPlexSansArabic_600SemiBold", fontSize: 14, textAlign: "center" },
  surahArabicName: { fontSize: 19, fontFamily: "IBMPlexSansArabic_600SemiBold" },
  countText: { fontFamily: "IBMPlexSansArabic_500Medium", fontSize: 11 },
  blocksContainer: { borderTopWidth: 1, paddingVertical: 10, paddingHorizontal: 14, gap: 12 },
  blockItem: { borderRadius: 4, padding: 12, gap: 10 },
  blockHeader: { flexDirection: "row", alignItems: "center" },
  actionBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  blockHeaderLeft: { gap: 4, marginEnd: 12 },
  blockRange: { fontFamily: "IBMPlexSansArabic_600SemiBold", fontSize: 12 },
  reviewBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3,
    borderWidth: 1, alignSelf: "flex-start",
  },
  reviewBadgeText: { fontFamily: "IBMPlexSansArabic_500Medium", fontSize: 10 },
  verseRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  masteryDotBtn: {
    width: 20, height: 20, borderRadius: 10, borderWidth: 1.5,
    alignItems: "center", justifyContent: "center",
    marginTop: 7, flexShrink: 0,
  },
  masteryDot: { width: 8, height: 8, borderRadius: 4 },
  verseText: { flex: 1, fontSize: 20, textAlign: "auto", lineHeight: 38 },
  emptyState: { alignItems: "center", paddingTop: 80, paddingHorizontal: 32, gap: 12 },
  emptyTitle: { fontFamily: "IBMPlexSansArabic_600SemiBold", fontSize: 17, textAlign: "center" },
  emptyDesc: { fontFamily: "IBMPlexSansArabic_400Regular", fontSize: 14, textAlign: "center", lineHeight: 24 },
});
