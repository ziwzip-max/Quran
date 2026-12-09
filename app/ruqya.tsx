import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useAudio } from "@/contexts/AudioContext";
import { useSurface } from "@/utils/useSurface";
import { SURAHS } from "@/constants/quranData";
import { RUQYA_DUAS, RUQYA_VERSES } from "@/constants/ruqya";

const surahName = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");

export default function RuqyaScreen() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const { playRange } = useAudio();
  const [tab, setTab] = useState<"quran" | "sunnah">("quran");

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="الرقية الشرعية" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <View style={styles.tabs}>
        {([["quran", "من القرآن"], ["sunnah", "من السنة"]] as const).map(([k, label]) => (
          <Pressable key={k} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }}
            style={[styles.tab, { borderColor: tab === k ? colors.gold : colors.border, backgroundColor: tab === k ? colors.gold + "22" : "transparent" }]}>
            <Text style={{ color: tab === k ? colors.gold : colors.textSecondary }}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.small, { color: colors.textMuted }]}>
          يقرأ المسلم على نفسه أو على المريض بنية الشفاء، مع اليقين بأن الشافي هو الله وحده.
        </Text>
        {tab === "quran" && RUQYA_VERSES.map((r) => (
          <View key={`${r.surah}:${r.from}`} style={[styles.card, paper.surface("soft")]}>
            <View style={styles.row}>
              <Text style={[styles.title, { color: colors.textPrimary, flex: 1 }]}>{r.title}</Text>
              <Text style={[styles.small, { color: colors.gold }]}>{surahName(r.surah)} {r.from === r.to ? r.from : `${r.from}–${r.to}`}</Text>
            </View>
            <Text style={[styles.arabic, { color: colors.textPrimary, fontFamily: arabicFontFamily }]}>
              {SURAHS[r.surah - 1].verses.slice(r.from - 1, r.to).map((v) => `${v.text.trim()} ﴿${v.number}﴾ `).join("")}
            </Text>
            <View style={styles.row}>
              <Pressable onPress={() => { playRange(r.surah, r.from, r.to, 1, 0).catch(() => {}); }} accessibilityRole="button" accessibilityLabel="استماع" style={[styles.icon, { borderColor: colors.border }]}>
                <Ionicons name="play" size={18} color={colors.gold} />
              </Pressable>
              <Pressable onPress={() => { playRange(r.surah, r.from, r.to, 3, 0).catch(() => {}); }} accessibilityRole="button" accessibilityLabel="استماع ثلاث مرات" style={[styles.icon, { borderColor: colors.border }]}>
                <Text style={{ color: colors.gold, fontWeight: "700" }}>×3</Text>
              </Pressable>
              <Pressable onPress={() => router.push({ pathname: "/surah/[id]", params: { id: String(r.surah), verse: String(r.from) } })} accessibilityRole="button" accessibilityLabel="افتح في السورة" style={[styles.icon, { borderColor: colors.border }]}>
                <Ionicons name="book-outline" size={18} color={colors.gold} />
              </Pressable>
            </View>
          </View>
        ))}
        {tab === "sunnah" && RUQYA_DUAS.map((d) => (
          <View key={d.text} style={[styles.card, paper.surface("soft")]}>
            <Text style={[styles.arabic, { color: colors.textPrimary, fontFamily: arabicFontFamily }]}>{d.text}</Text>
            <View style={styles.row}>
              <Text style={[styles.small, { color: colors.gold, flex: 1 }]}>{d.source}{d.note ? ` · ${d.note}` : ""}</Text>
              {d.count ? <Text style={[styles.badge, { color: colors.gold, borderColor: colors.gold }]}>×{d.count}</Text> : null}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tabs: { flexDirection: "row", gap: 8, paddingHorizontal: 12, paddingTop: 8 },
  tab: { flex: 1, borderWidth: 1, borderRadius: 999, paddingVertical: 8, alignItems: "center" },
  content: { padding: 12, gap: 10, paddingBottom: 60 },
  card: { borderRadius: 12, padding: 14, gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { fontSize: 16, fontWeight: "700", textAlign: "auto" },
  small: { fontSize: 12, lineHeight: 19, textAlign: "auto" },
  arabic: { fontSize: 21, lineHeight: 42, textAlign: "auto", writingDirection: "rtl" },
  icon: { minWidth: 44, height: 40, borderWidth: 1, borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, fontSize: 12 },
});
