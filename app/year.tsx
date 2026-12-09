import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useMastery } from "@/contexts/MasteryContext";
import { useSurface } from "@/utils/useSurface";
import { shareText } from "@/utils/share";
import { PRAYER_LOG_KEY, TASBIH_KEY } from "@/utils/worship";
import { SESSIONS_KEY } from "@/utils/sessions";
import { KHATMA_KEY } from "@/utils/khatma";
import { GREAT_READ_KEY } from "@/constants/greatVerses";
import { JOURNEYS_KEY } from "@/constants/journeys";
import { yearReview, type YearReview } from "@/utils/yearReview";

const MONTHS = ["جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان", "جويلية", "أوت", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const fmt = (n: number) => n.toLocaleString("en-US");

export default function YearScreen() {
  const { colors } = useSettings();
  const paper = useSurface();
  const { masteryMap } = useMastery();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [r, setR] = useState<YearReview | null>(null);

  useEffect(() => {
    let alive = true;
    AsyncStorage.multiGet(["al_hifz_daily_counts", PRAYER_LOG_KEY, TASBIH_KEY, SESSIONS_KEY, GREAT_READ_KEY, KHATMA_KEY, JOURNEYS_KEY]).then((rows) => {
      const get = <T,>(i: number, d: T): T => { try { return rows[i][1] ? JSON.parse(rows[i][1]!) : d; } catch { return d; } };
      const journeys = get<Record<string, number[]>>(6, {});
      if (alive) setR(yearReview({
        year,
        dailyCounts: get(0, {}),
        prayerLog: get(1, {}),
        tasbihDaily: get<{ daily?: Record<string, number> }>(2, {}).daily ?? {},
        mastery: masteryMap,
        sessions: get(3, []),
        greatRead: get<string[]>(4, []).length,
        khatmaPages: get<{ donePage?: number } | null>(5, null)?.donePage ?? 0,
        journeySteps: Object.values(journeys).reduce((a, l) => a + l.length, 0),
      }));
    });
    return () => { alive = false; };
  }, [year, masteryMap]);

  const tiles: [string, string, keyof typeof Ionicons.glyphMap][] = r ? [
    [fmt(r.memorised), "آية محفوظة", "school-outline"],
    [fmt(r.learning), "آية قيد الحفظ", "leaf-outline"],
    [fmt(r.reviews), "مراجعة", "refresh-outline"],
    [fmt(r.activeDays), "يوم نشاط", "calendar-outline"],
    [fmt(r.bestStreak), "أطول سلسلة مراجعة", "flame-outline"],
    [fmt(r.prayers), `صلاة مسجّلة (${fmt(r.prayersOnTime)} في وقتها)`, "time-outline"],
    [fmt(r.tasbih), "تسبيحة", "ellipse-outline"],
    [fmt(r.sessions), `جلسة تسميع (${fmt(r.flawlessSessions)} بلا خطأ)`, "mic-outline"],
    [fmt(r.khatmaPages), "صفحة في الختمة", "book-outline"],
    [fmt(r.greatRead), "آية مختارة تدبّرتها", "star-outline"],
    [fmt(r.journeySteps), "محطة من قصص الأنبياء", "trail-sign-outline"],
  ] : [];

  const share = () => {
    if (!r) return;
    shareText([
      `حصادي في ${year} مع تطبيق الحفظ:`,
      `• ${fmt(r.memorised)} آية محفوظة`,
      `• ${fmt(r.reviews)} مراجعة في ${fmt(r.activeDays)} يومًا`,
      `• ${fmt(r.prayers)} صلاة مسجّلة`,
      `• ${fmt(r.tasbih)} تسبيحة`,
      "نسأل الله القبول.",
    ].join("\n"));
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="حصاد العام" titleFont="IBMPlexSansArabic_400Regular" titleSize={18}
        right={<Pressable onPress={share} hitSlop={10} accessibilityRole="button" accessibilityLabel="مشاركة"><Ionicons name="share-outline" size={22} color={colors.gold} /></Pressable>} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.years}>
          <Pressable onPress={() => setYear(year - 1)} accessibilityRole="button" accessibilityLabel="السنة السابقة" hitSlop={10}><Ionicons name="chevron-forward" size={22} color={colors.gold} /></Pressable>
          <Text style={[styles.year, { color: colors.gold }]}>{year}</Text>
          <Pressable disabled={year >= thisYear} onPress={() => setYear(year + 1)} accessibilityRole="button" accessibilityLabel="السنة التالية" hitSlop={10}>
            <Ionicons name="chevron-back" size={22} color={year >= thisYear ? colors.border : colors.gold} />
          </Pressable>
        </View>
        {r && r.bestMonth !== null && (
          <Text style={[styles.note, { color: colors.textSecondary }]}>أنشط شهر في المراجعة: {MONTHS[r.bestMonth]}</Text>
        )}
        <View style={styles.grid}>
          {tiles.map(([value, label, icon]) => (
            <View key={label} style={[styles.tile, paper.surface("strong")]}>
              <Ionicons name={icon} size={20} color={colors.gold} />
              <Text style={[styles.value, { color: colors.textPrimary }]}>{value}</Text>
              <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
            </View>
          ))}
        </View>
        <Text style={[styles.note, { color: colors.textMuted }]}>الآيات المحفوظة تعرض حالتك اليوم؛ بقية الأرقام خاصة بالسنة المختارة.</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 12, gap: 12, paddingBottom: 60 },
  years: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 18 },
  year: { fontSize: 30, fontWeight: "800" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tile: { width: "47%", flexGrow: 1, borderRadius: 14, padding: 14, gap: 4, alignItems: "center" },
  value: { fontSize: 26, fontWeight: "800" },
  label: { fontSize: 12, textAlign: "center" },
  note: { fontSize: 12, textAlign: "center", lineHeight: 19 },
});
