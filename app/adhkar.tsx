import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { useStored } from "@/utils/useStored";
import { SURAHS } from "@/constants/quranData";
import { ADHKAR, ADHKAR_TITLES, currentAdhkarSet, type AdhkarSet, type Dhikr } from "@/constants/adhkarData";
import { ADHKAR_KEY, localDay } from "@/utils/worship";

const SETS: AdhkarSet[] = ["morning", "evening", "prayer"];

/** Progress for today only: { day, counts: { [setId_dhikrId]: n } }. */
interface Progress { day: string; counts: Record<string, number> }

function dhikrText(d: Dhikr): string {
  if (d.text) return d.text;
  return (d.quran ?? [])
    .map(([s, a, b]) => SURAHS[s - 1].verses.slice(a - 1, b).map((v) => `${v.text.trim()} ﴿${v.number}﴾`).join(" "))
    .join("\n\n");
}

export default function AdhkarScreen() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const [set, setSet] = useState<AdhkarSet>(() => currentAdhkarSet(new Date().getHours()));
  const [stored, setStored] = useStored<Progress>(ADHKAR_KEY, { day: "", counts: {} });
  const today = localDay();
  const counts = stored.day === today ? stored.counts : {};
  const items = ADHKAR[set];

  const done = items.filter((d) => (counts[d.id] ?? 0) >= d.count).length;

  const tap = (d: Dhikr) => {
    const n = counts[d.id] ?? 0;
    if (n >= d.count) return;
    const next = n + 1;
    setStored({ day: today, counts: { ...counts, [d.id]: next } });
    if (next >= d.count) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const reset = () => {
    const c = { ...counts };
    items.forEach((d) => delete c[d.id]);
    setStored({ day: today, counts: c });
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader
        title="الأذكار"
        titleFont="IBMPlexSansArabic_400Regular"
        titleSize={18}
        right={
          <Pressable onPress={reset} hitSlop={10} accessibilityRole="button" accessibilityLabel="إعادة العدّ">
            <Ionicons name="refresh-outline" size={22} color={colors.textSecondary} />
          </Pressable>
        }
      />
      <View style={styles.tabs}>
        {SETS.map((s) => (
          <Pressable
            key={s}
            onPress={() => setSet(s)}
            accessibilityRole="tab"
            accessibilityState={{ selected: set === s }}
            style={[styles.tab, { borderColor: set === s ? colors.gold : colors.border, backgroundColor: set === s ? colors.gold + "22" : "transparent" }]}
          >
            <Text style={{ color: set === s ? colors.gold : colors.textSecondary, fontSize: 14 }}>{ADHKAR_TITLES[s]}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={[styles.progress, { color: done === items.length ? colors.success : colors.textSecondary }]}>
        {done === items.length ? "أتممت الأذكار، تقبّل الله" : `${done} / ${items.length}`}
      </Text>
      <ScrollView contentContainerStyle={styles.content}>
        {items.map((d) => {
          const n = counts[d.id] ?? 0;
          const complete = n >= d.count;
          return (
            <Pressable
              key={d.id}
              onPress={() => tap(d)}
              accessibilityRole="button"
              accessibilityLabel={`${d.note ?? ""} ${n} من ${d.count}`}
              style={[styles.card, paper.surface("strong"), complete && { opacity: 0.55, borderColor: colors.success }]}
            >
              {d.note ? <Text style={[styles.note, { color: colors.gold }]}>{d.note}</Text> : null}
              <Text style={[styles.text, { color: colors.textPrimary, fontFamily: arabicFontFamily }]}>{dhikrText(d)}</Text>
              <View style={styles.footer}>
                <Text style={[styles.source, { color: colors.textMuted }]}>{d.source}</Text>
                <View style={[styles.counter, { backgroundColor: complete ? colors.success : colors.gold }]}>
                  <Text style={[styles.counterText, { color: colors.bgDark }]}>
                    {complete ? "✓" : d.count === 1 ? "مرة" : `${n} / ${d.count}`}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tabs: { flexDirection: "row", gap: 8, padding: 12, paddingBottom: 4, flexWrap: "wrap" },
  tab: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 7 },
  progress: { fontSize: 13, paddingHorizontal: 16, textAlign: "auto" },
  content: { padding: 12, gap: 10, paddingBottom: 60 },
  card: { borderRadius: 10, padding: 14, gap: 10 },
  note: { fontSize: 13, fontWeight: "700", textAlign: "auto" },
  text: { fontSize: 21, lineHeight: 40, textAlign: "auto", writingDirection: "rtl" },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  source: { fontSize: 12, flexShrink: 1 },
  counter: { borderRadius: 16, minWidth: 64, paddingHorizontal: 12, paddingVertical: 6, alignItems: "center" },
  counterText: { fontSize: 15, fontWeight: "700" },
});
