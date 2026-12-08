import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { SURAHS } from "@/constants/quranData";
import { NAMES_OF_ALLAH, THEMES_INDEX } from "@/constants/themesIndex";

const surahName = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");

export default function ThemesScreen() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const [tab, setTab] = useState<"themes" | "names">("themes");
  const [open, setOpen] = useState<string | null>(null);

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="المواضيع والأسماء الحسنى" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <View style={styles.tabs}>
        {([["themes", "مواضيع القرآن"], ["names", "أسماء الله الحسنى"]] as const).map(([k, label]) => (
          <Pressable
            key={k}
            onPress={() => setTab(k)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === k }}
            style={[styles.tab, { borderColor: tab === k ? colors.gold : colors.border, backgroundColor: tab === k ? colors.gold + "22" : "transparent" }]}
          >
            <Text style={{ color: tab === k ? colors.gold : colors.textSecondary }}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {tab === "themes" &&
          THEMES_INDEX.map((t) => {
            const expanded = open === t.title;
            return (
              <View key={t.title} style={[styles.card, paper.surface("soft")]}>
                <Pressable onPress={() => setOpen(expanded ? null : t.title)} style={styles.head} accessibilityRole="button" accessibilityState={{ expanded }}>
                  <Ionicons name={t.icon as keyof typeof Ionicons.glyphMap} size={20} color={colors.gold} />
                  <Text style={[styles.title, { color: colors.textPrimary }]}>{t.title}</Text>
                  <Text style={[styles.small, { color: colors.textMuted }]}>{t.refs.length} مواضع</Text>
                  <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
                </Pressable>
                {expanded &&
                  t.refs.map(([s, a, b]) => (
                    <Pressable
                      key={`${s}:${a}`}
                      onPress={() => router.push({ pathname: "/surah/[id]", params: { id: String(s), verse: String(a) } })}
                      style={[styles.verse, { borderTopColor: colors.border }]}
                      accessibilityRole="button"
                    >
                      <Text style={[styles.ref, { color: colors.gold }]}>
                        {surahName(s)} {a === b ? a : `${a}–${b}`}
                      </Text>
                      <Text style={[styles.arabic, { color: colors.textPrimary, fontFamily: arabicFontFamily }]} numberOfLines={4}>
                        {SURAHS[s - 1].verses.slice(a - 1, b).map((v) => v.text.trim()).join(" ۝ ")}
                      </Text>
                    </Pressable>
                  ))}
              </View>
            );
          })}
        {tab === "names" && (
          <View style={styles.grid}>
            {NAMES_OF_ALLAH.map((n, i) => (
              <View key={n} style={[styles.name, paper.surface("soft")]}>
                <Text style={[styles.tiny, { color: colors.textMuted }]}>{i + 1}</Text>
                <Text style={[styles.nameText, { color: colors.textPrimary }]}>{n}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tabs: { flexDirection: "row", gap: 8, padding: 12, paddingBottom: 4 },
  tab: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 7 },
  content: { padding: 12, gap: 10, paddingBottom: 60 },
  card: { borderRadius: 10, overflow: "hidden" },
  head: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14 },
  title: { fontSize: 16, fontWeight: "700", flex: 1, textAlign: "auto" },
  small: { fontSize: 12 },
  tiny: { fontSize: 10 },
  verse: { padding: 14, gap: 6, borderTopWidth: StyleSheet.hairlineWidth },
  ref: { fontSize: 13, fontWeight: "700", textAlign: "auto" },
  arabic: { fontSize: 20, lineHeight: 38, textAlign: "auto", writingDirection: "rtl" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  name: { width: "31%", flexGrow: 1, borderRadius: 10, paddingVertical: 12, alignItems: "center", gap: 2 },
  nameText: { fontSize: 19, fontFamily: "NotoNaskhArabic_400Regular" },
});
