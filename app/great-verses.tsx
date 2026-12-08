import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { SURAHS } from "@/constants/quranData";
import { GREAT_CATEGORIES, GREAT_VERSES, type GreatCategory } from "@/constants/greatVerses";

const surahName = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");
const MAX_SHOWN = 3;

export default function GreatVersesScreen() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const params = useLocalSearchParams<{ cat?: string }>();
  const [cat, setCat] = useState<GreatCategory>(
    GREAT_CATEGORIES.some((c) => c.key === params.cat) ? (params.cat as GreatCategory) : "عظيمة",
  );
  const list = GREAT_VERSES.filter((g) => g.category === cat);

  const open = (surah: number, verse: number) =>
    router.push({ pathname: "/surah/[id]", params: { id: String(surah), verse: String(verse) } });

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="آيات مختارة" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <View style={styles.tabs}>
        {GREAT_CATEGORIES.map((c) => (
          <Pressable
            key={c.key}
            onPress={() => setCat(c.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: cat === c.key }}
            style={[styles.tab, { borderColor: cat === c.key ? colors.gold : colors.border, backgroundColor: cat === c.key ? colors.gold + "22" : "transparent" }]}
          >
            <Ionicons name={c.icon as keyof typeof Ionicons.glyphMap} size={15} color={cat === c.key ? colors.gold : colors.textMuted} />
            <Text style={{ color: cat === c.key ? colors.gold : colors.textSecondary, fontSize: 14 }}>{c.label}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.hint, { color: colors.textMuted }]}>اضغط على الآية لفتحها في سورتها، ثم ثبّتها أو احفظها من هناك.</Text>
        {list.map((g) => {
          const verses = SURAHS[g.surah - 1].verses.slice(g.from - 1, g.to);
          const ref = `${surahName(g.surah)} ${g.from === g.to ? g.from : `${g.from}–${g.to}`}`;
          return (
            <View key={`${g.surah}:${g.from}`} style={[styles.card, paper.surface("strong")]}>
              <View style={styles.head}>
                <Text style={[styles.title, { color: colors.textPrimary }]}>{g.title}</Text>
                <Text style={[styles.ref, { color: colors.gold }]}>{ref}</Text>
              </View>
              <Pressable onPress={() => open(g.surah, g.from)} accessibilityRole="button" accessibilityLabel={`افتح ${ref}`}>
                <Text style={[styles.arabic, { color: colors.textPrimary, fontFamily: arabicFontFamily }]}>
                  {verses.slice(0, MAX_SHOWN).map((v) => `${v.text.trim()} ﴿${v.number}﴾`).join(" ")}
                  {verses.length > MAX_SHOWN ? " …" : ""}
                </Text>
              </Pressable>
              <View style={[styles.box, { backgroundColor: colors.gold + "12" }]}>
                <Text style={[styles.label, { color: colors.gold }]}>الرسالة</Text>
                <Text style={[styles.body, { color: colors.textPrimary }]}>{g.message}</Text>
              </View>
              {g.context ? (
                <View style={styles.contextRow}>
                  <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
                  <Text style={[styles.context, { color: colors.textSecondary }]}>{g.context}</Text>
                </View>
              ) : null}
              <Pressable onPress={() => open(g.surah, g.from)} style={styles.openRow} accessibilityRole="button">
                <Text style={{ color: colors.gold, fontSize: 13 }}>افتح في السورة للتثبيت والحفظ</Text>
                <Ionicons name="chevron-back" size={14} color={colors.gold} />
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tabs: { flexDirection: "row", flexWrap: "wrap", gap: 8, padding: 12, paddingBottom: 4 },
  tab: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 },
  content: { padding: 12, gap: 12, paddingBottom: 60 },
  hint: { fontSize: 12, textAlign: "auto" },
  card: { borderRadius: 12, padding: 14, gap: 10 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  title: { fontSize: 16, fontWeight: "700", flexShrink: 1, textAlign: "auto" },
  ref: { fontSize: 13 },
  arabic: { fontSize: 22, lineHeight: 44, textAlign: "auto", writingDirection: "rtl" },
  box: { borderRadius: 8, padding: 10, gap: 4 },
  label: { fontSize: 12, fontWeight: "700", textAlign: "auto" },
  body: { fontSize: 15, lineHeight: 25, textAlign: "auto" },
  contextRow: { flexDirection: "row", gap: 6, alignItems: "flex-start" },
  context: { fontSize: 13, lineHeight: 21, flex: 1, textAlign: "auto" },
  openRow: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start" },
});
