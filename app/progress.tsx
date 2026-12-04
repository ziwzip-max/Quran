import React, { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { DEFAULT_GOAL, GOAL_CHOICES, GOAL_KEY, lastDays, streaks, dayKey, type DailyCounts } from "@/utils/goals";

const WEEKDAY = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];

export default function ProgressScreen() {
  const { colors } = useSettings();
  const paper = useSurface();
  const [counts, setCounts] = useState<DailyCounts>({});
  const [goal, setGoal] = useState<number>(DEFAULT_GOAL);

  useFocusEffect(
    useCallback(() => {
      AsyncStorage.multiGet(["al_hifz_daily_counts", GOAL_KEY]).then(([[, c], [, g]]) => {
        try { setCounts(c ? JSON.parse(c) : {}); } catch {}
        const n = g ? Number(g) : DEFAULT_GOAL;
        setGoal(Number.isFinite(n) && n > 0 ? n : DEFAULT_GOAL);
      });
    }, []),
  );

  const chooseGoal = (g: number) => {
    setGoal(g);
    AsyncStorage.setItem(GOAL_KEY, String(g)).catch(() => {});
  };

  const today = counts[dayKey(Date.now())] ?? 0;
  const { current, best } = streaks(counts, goal);
  const week = lastDays(counts, 7);
  const max = Math.max(goal, ...week.map((d) => d.count), 1);
  const pct = Math.min(100, Math.round((today / goal) * 100));

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="الأهداف والمواظبة" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, paper.surface("soft")]}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>اليوم</Text>
          <Text style={[styles.big, { color: pct >= 100 ? colors.success : colors.gold }]}>{today} / {goal}</Text>
          <View style={[styles.track, { backgroundColor: colors.border }]}>
            <View style={[styles.fillBar, { width: `${pct}%`, backgroundColor: pct >= 100 ? colors.success : colors.gold }]} />
          </View>
          <Text style={[styles.label, { color: colors.textMuted }]}>{pct >= 100 ? "أحسنت، أتممت هدف اليوم" : "آيات تمت مراجعتها اليوم"}</Text>
        </View>

        <View style={styles.row}>
          <View style={[styles.card, styles.half, paper.surface("soft")]}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>المواظبة الحالية</Text>
            <Text style={[styles.big, { color: colors.gold }]}>{current}</Text>
            <Text style={[styles.label, { color: colors.textMuted }]}>{current === 1 ? "يوم" : "أيام"}</Text>
          </View>
          <View style={[styles.card, styles.half, paper.surface("soft")]}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>أفضل مواظبة</Text>
            <Text style={[styles.big, { color: colors.textPrimary }]}>{best}</Text>
            <Text style={[styles.label, { color: colors.textMuted }]}>{best === 1 ? "يوم" : "أيام"}</Text>
          </View>
        </View>

        <Text style={[styles.section, { color: colors.gold }]}>آخر 7 أيام</Text>
        <View style={[styles.card, styles.chart, paper.surface("soft")]}>
          {week.map((d) => (
            <View key={d.day} style={styles.barCol}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>{d.count}</Text>
              <View style={[styles.bar, { height: Math.max(4, (d.count / max) * 90), backgroundColor: d.count >= goal ? colors.success : colors.gold + "99" }]} />
              <Text style={[styles.tiny, { color: colors.textMuted }]}>{WEEKDAY[new Date(d.day + "T12:00:00Z").getUTCDay()]}</Text>
            </View>
          ))}
        </View>

        <Text style={[styles.section, { color: colors.gold }]}>هدفي اليومي (آيات)</Text>
        <View style={styles.row}>
          {GOAL_CHOICES.map((g) => (
            <Pressable
              key={g}
              onPress={() => chooseGoal(g)}
              style={[styles.chip, { borderColor: goal === g ? colors.gold : colors.border, backgroundColor: goal === g ? colors.gold + "22" : "transparent" }]}
            >
              <Text style={{ color: goal === g ? colors.gold : colors.textSecondary, fontSize: 15 }}>{g}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 14, gap: 12, paddingBottom: 60 },
  card: { padding: 16, borderRadius: 10, alignItems: "center", gap: 6 },
  half: { flex: 1 },
  row: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  label: { fontSize: 13 },
  tiny: { fontSize: 11 },
  big: { fontSize: 36, fontWeight: "700" },
  section: { fontSize: 15, fontWeight: "700", marginTop: 6, textAlign: "auto" },
  track: { height: 8, borderRadius: 4, alignSelf: "stretch", overflow: "hidden" },
  fillBar: { height: 8 },
  chart: { flexDirection: "row", justifyContent: "space-around", alignItems: "flex-end", paddingTop: 20 },
  barCol: { alignItems: "center", gap: 4, flex: 1 },
  bar: { width: 18, borderRadius: 3 },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 8 },
});
