import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSettings } from "@/contexts/SettingsContext";
import { prayerMonth, type PrayerLog } from "@/utils/worship";

const MONTHS = ["جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان", "جويلية", "أوت", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const WEEK = ["س", "ح", "ن", "ث", "ر", "خ", "ج"];

/** Month grid of the prayer log: each day shaded by how many of the five prayers were logged. */
export function PrayerMonth({ log, today }: { log: PrayerLog; today: string }) {
  const { colors } = useSettings();
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const data = prayerMonth(log, ym.y, ym.m);
  const shift = (k: number) => setYm(({ y, m }) => { const d = new Date(y, m + k, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const isCurrent = ym.y === now.getFullYear() && ym.m === now.getMonth();
  const shade = (c: number) => (c === 0 ? "transparent" : c === 5 ? colors.success : colors.success + ["", "30", "50", "70", "A0"][c]);
  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Pressable onPress={() => shift(-1)} accessibilityRole="button" accessibilityLabel="الشهر السابق" hitSlop={10}><Ionicons name="chevron-forward" size={20} color={colors.gold} /></Pressable>
        <Text style={[styles.title, { color: colors.textPrimary }]}>{MONTHS[ym.m]} {ym.y}</Text>
        <Pressable onPress={() => shift(1)} disabled={isCurrent} accessibilityRole="button" accessibilityLabel="الشهر التالي" hitSlop={10}>
          <Ionicons name="chevron-back" size={20} color={isCurrent ? colors.border : colors.gold} />
        </Pressable>
      </View>
      <View style={styles.grid}>
        {WEEK.map((w) => <Text key={w} style={[styles.cell, styles.week, { color: colors.textMuted }]}>{w}</Text>)}
        {Array.from({ length: data.blanks }, (_, i) => <View key={`b${i}`} style={styles.cell} />)}
        {data.cells.map((c) => (
          <View key={c.day} accessibilityLabel={`${c.date}: ${c.done} من 5`} style={[styles.cell, styles.day, { backgroundColor: shade(c.done), borderColor: c.day === today ? colors.gold : colors.border }]}>
            <Text style={{ fontSize: 12, color: c.done >= 4 ? "#fff" : c.day > today ? colors.textMuted : colors.textPrimary }}>{c.date}</Text>
          </View>
        ))}
      </View>
      <Text style={[styles.sum, { color: colors.textSecondary }]}>
        {data.done} صلاة · في وقتها {data.onTime} · أيام كاملة {data.fullDays}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8, marginTop: 8 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { fontSize: 15, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap", direction: "rtl" },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, padding: 2, alignItems: "center", justifyContent: "center" },
  week: { fontSize: 11, aspectRatio: undefined, paddingVertical: 4, textAlign: "center" },
  day: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 8 },
  sum: { fontSize: 12, textAlign: "center" },
});
