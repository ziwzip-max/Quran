import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { useStored } from "@/utils/useStored";
import { usePrayerSettings } from "@/utils/prayerSettings";
import { formatHijri, hijriDate } from "@/utils/hijri";
import {
  ADHKAR_KEY, DEFAULT_TASBIH, PRAYERS, PRAYER_LOG_KEY, PRAYER_NAMES, TASBIH_KEY,
  localDay, nextFastingDay, prayerHistory, prayerStats, togglePrayer,
  type PrayerLog, type TasbihState,
} from "@/utils/worship";
import { ADHKAR, ADHKAR_TITLES, currentAdhkarSet } from "@/constants/adhkarData";
import { BUILT_IN_DUAS } from "@/constants/duaaData";
import { SURAHS } from "@/constants/quranData";

const WEEK = 7;

export default function WorshipScreen() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const { settings } = usePrayerSettings();
  const now = new Date();
  const today = localDay();
  const hijri = hijriDate(now, settings.hijriOffset);

  const [adhkar] = useStored<{ day: string; counts: Record<string, number> }>(ADHKAR_KEY, { day: "", counts: {} });
  const [tasbih] = useStored<TasbihState>(TASBIH_KEY, DEFAULT_TASBIH);
  const [log, setLog] = useStored<PrayerLog>(PRAYER_LOG_KEY, {});

  const set = currentAdhkarSet(now.getHours());
  const items = ADHKAR[set];
  const counts = adhkar.day === today ? adhkar.counts : {};
  const done = items.filter((d) => (counts[d.id] ?? 0) >= d.count).length;
  const nextDhikr = items.find((d) => (counts[d.id] ?? 0) < d.count);
  const preview = nextDhikr
    ? nextDhikr.text ?? (nextDhikr.quran ?? []).map(([s, a]) => SURAHS[s - 1].verses[a - 1].text.trim()).join(" ")
    : "أتممت الأذكار، تقبّل الله";

  const todayLog = log[today] ?? {};
  const history = prayerHistory(log, WEEK, today);
  const streak = prayerStats(log, 1, today).streak;
  const fast = nextFastingDay(now, settings.hijriOffset);
  const dua = BUILT_IN_DUAS[Math.floor(Date.now() / 86400000) % BUILT_IN_DUAS.length];

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader
        title="العبادات اليومية"
        titleFont="IBMPlexSansArabic_400Regular"
        titleSize={18}
        right={<Text style={[styles.small, { color: colors.textMuted }]}>{formatHijri(hijri)}</Text>}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, paper.surface("strong")]}>
          <View style={styles.row}>
            <Text style={[styles.small, { color: colors.gold }]}>الآن</Text>
            <Text style={[styles.small, { color: colors.textMuted }]}>{done} / {items.length}</Text>
          </View>
          <Text style={[styles.h2, { color: colors.textPrimary }]}>{ADHKAR_TITLES[set]}</Text>
          <View style={[styles.track, { backgroundColor: colors.border }]}>
            <View style={{ width: `${items.length ? (done / items.length) * 100 : 0}%`, height: "100%", backgroundColor: done === items.length ? colors.success : colors.gold }} />
          </View>
          <Text numberOfLines={2} style={[styles.preview, { color: colors.textSecondary, fontFamily: arabicFontFamily }]}>{preview}</Text>
          <Pressable onPress={() => router.push("/adhkar")} accessibilityRole="button" style={[styles.primary, { backgroundColor: colors.gold }]}>
            <Text style={[styles.primaryText, { color: colors.bgDark }]}>{done === 0 ? "ابدأ الأذكار" : done === items.length ? "عرض الأذكار" : "تابع الأذكار"}</Text>
          </Pressable>
        </View>

        <View style={styles.grid}>
          <Pressable onPress={() => router.push("/tasbih")} accessibilityRole="button" accessibilityLabel="السبحة" style={[styles.tile, paper.surface("strong")]}>
            <Text style={[styles.small, { color: colors.textMuted }]}>السبحة</Text>
            <Text style={[styles.big, { color: colors.gold }]}>{tasbih.daily[today] ?? 0}</Text>
            <Text numberOfLines={1} style={[styles.small, { color: colors.textPrimary }]}>{tasbih.phrase}</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/calendar")} accessibilityRole="button" accessibilityLabel="التقويم والصيام" style={[styles.tile, paper.surface("strong")]}>
            <Text style={[styles.small, { color: colors.textMuted }]}>الصيام</Text>
            <Text numberOfLines={2} style={[styles.mid, { color: colors.textPrimary }]}>{fast ?? "لا صيام مستحب قريب"}</Text>
            <Text style={[styles.small, { color: colors.gold }]}>التقويم الهجري</Text>
          </Pressable>
        </View>

        <View style={styles.grid}>
          {([["/ruqya", "الرقية", "medkit-outline"], ["/guides", "الوضوء والصلاة", "water-outline"], ["/zakat", "الزكاة", "calculator-outline"]] as const).map(([href, label, icon]) => (
            <Pressable key={href} onPress={() => router.push(href)} accessibilityRole="button" style={[styles.tile, styles.mini, paper.surface("soft")]}>
              <Ionicons name={icon} size={20} color={colors.gold} />
              <Text style={[styles.small, { color: colors.textPrimary }]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={[styles.card, paper.surface("strong")]}>
          <View style={styles.row}>
            <Text style={[styles.h3, { color: colors.textPrimary }]}>صلوات اليوم</Text>
            <Text style={[styles.small, { color: colors.textMuted }]}>
              {PRAYERS.filter((p) => todayLog[p]).length} / 5{streak > 1 ? ` · ${streak} أيام متتالية` : ""}
            </Text>
          </View>
          <View style={styles.prayers}>
            {PRAYERS.map((p) => {
              const mark = todayLog[p];
              return (
                <Pressable
                  key={p}
                  onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setLog((prev) => togglePrayer(prev, today, p)); }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: !!mark }}
                  accessibilityLabel={`${PRAYER_NAMES[p]}${mark === "late" ? "، قضاء" : ""}`}
                  style={styles.prayer}
                >
                  <View style={[styles.dot, { borderColor: mark ? (mark === "late" ? colors.textMuted : colors.gold) : colors.border, backgroundColor: mark === "on_time" ? colors.gold : mark === "late" ? colors.textMuted : "transparent" }]}>
                    {mark && <Ionicons name={mark === "late" ? "time-outline" : "checkmark"} size={18} color={colors.bgDark} />}
                  </View>
                  <Text style={[styles.small, { color: mark ? colors.textPrimary : colors.textMuted }]}>{PRAYER_NAMES[p]}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.bars} accessibilityLabel={`آخر ${WEEK} أيام: ${history.join("، ")}`}>
            {history.map((n, i) => (
              <View key={i} style={[styles.barSlot, { backgroundColor: colors.border + "55" }]}>
                <View style={{ height: `${(n / 5) * 100}%`, backgroundColor: i === WEEK - 1 ? colors.gold + "99" : colors.gold, borderRadius: 3 }} />
              </View>
            ))}
          </View>
          <View style={styles.row}>
            <Text style={[styles.small, { color: colors.textMuted }]}>آخر {WEEK} أيام · اضغط مرتين للقضاء</Text>
            <Pressable onPress={() => router.push("/prayer")} hitSlop={8} accessibilityRole="button">
              <Text style={[styles.small, { color: colors.gold }]}>أوقات الصلاة</Text>
            </Pressable>
          </View>
        </View>

        <Pressable onPress={() => router.push("/dua")} accessibilityRole="button" style={[styles.duaRow, paper.surface("strong")]}>
          <Ionicons name="hand-left-outline" size={22} color={colors.gold} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.small, { color: colors.gold }]}>دعاء اليوم · {dua.title}</Text>
            <Text numberOfLines={2} style={[styles.duaText, { color: colors.textPrimary, fontFamily: arabicFontFamily }]}>{dua.arabic}</Text>
          </View>
          <Ionicons name="chevron-back" size={16} color={colors.textMuted} />
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 12, gap: 12, paddingBottom: 60 },
  card: { borderRadius: 16, padding: 14, gap: 10 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  small: { fontSize: 12, textAlign: "auto" },
  h2: { fontSize: 18, fontWeight: "700", textAlign: "auto" },
  h3: { fontSize: 15, fontWeight: "700", textAlign: "auto" },
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  preview: { fontSize: 18, lineHeight: 34, textAlign: "auto", writingDirection: "rtl" },
  primary: { alignSelf: "flex-start", borderRadius: 10, paddingHorizontal: 18, minHeight: 44, justifyContent: "center" },
  primaryText: { fontSize: 14, fontWeight: "700" },
  grid: { flexDirection: "row", gap: 10 },
  tile: { flex: 1, borderRadius: 14, padding: 14, gap: 4 },
  mini: { alignItems: "center", paddingVertical: 12 },
  big: { fontSize: 30, fontWeight: "700", lineHeight: 38 },
  mid: { fontSize: 16, fontWeight: "700", lineHeight: 26, textAlign: "auto", minHeight: 38 },
  prayers: { flexDirection: "row", justifyContent: "space-between" },
  prayer: { alignItems: "center", gap: 4, minWidth: 48 },
  dot: { width: 38, height: 38, borderRadius: 19, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  bars: { flexDirection: "row", gap: 4, height: 36, alignItems: "flex-end" },
  barSlot: { flex: 1, height: "100%", borderRadius: 3, justifyContent: "flex-end" },
  duaRow: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 14, padding: 12 },
  duaText: { fontSize: 16, lineHeight: 28, textAlign: "auto", writingDirection: "rtl" },
});
