import React, { useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSettings } from "@/contexts/SettingsContext";
import { useBookmarks } from "@/contexts/BookmarksContext";
import { useAudio } from "@/contexts/AudioContext";
import { useSurface } from "@/utils/useSurface";
import { SURAHS } from "@/constants/quranData";
import { SELECTED_PASSAGES, type Passage } from "@/constants/selectedPassages";

const surahName = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");
const refOf = ([s, a, b]: Passage) => `${surahName(s)} ${a === b ? a : `${a}–${b}`}`;
const MAX_VERSES = 8;

/** The user's compilation of moving passages, filterable by surah; a row opens to the full passage. */
export function PassagesList({ header }: { header?: React.ReactElement }) {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const { playRange } = useAudio();
  const [surah, setSurah] = useState<number | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const surahs = useMemo(() => [...new Set(SELECTED_PASSAGES.map((p) => p[0]))], []);
  const list = useMemo(() => (surah ? SELECTED_PASSAGES.filter((p) => p[0] === surah) : SELECTED_PASSAGES), [surah]);

  const chip = (on: boolean) => [styles.chip, { borderColor: on ? colors.gold : colors.border, backgroundColor: on ? colors.gold + "22" : "transparent" }];

  return (
    <FlatList
      data={list as Passage[]}
      keyExtractor={(p) => p.join(":")}
      contentContainerStyle={styles.content}
      initialNumToRender={12}
      windowSize={7}
      ListHeaderComponent={
        <View style={{ gap: 8 }}>
          {header}
          <Text style={[styles.small, { color: colors.textMuted }]}>
            {SELECTED_PASSAGES.length} مقطعًا مؤثرًا في العقيدة والأخلاق والمواعظ، من سورة الفاتحة إلى سورة الناس.
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Pressable onPress={() => setSurah(null)} style={chip(surah === null)}>
              <Text style={{ color: surah === null ? colors.gold : colors.textSecondary, fontSize: 13 }}>الكل</Text>
            </Pressable>
            {surahs.map((s) => (
              <Pressable key={s} onPress={() => { setSurah(s); setOpen(null); }} style={chip(surah === s)}>
                <Text style={{ color: surah === s ? colors.gold : colors.textSecondary, fontSize: 13 }}>{surahName(s)}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      }
      ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
      renderItem={({ item: p }) => {
        const key = p.join(":");
        const [s, a, b] = p;
        const verses = SURAHS[s - 1].verses.slice(a - 1, b);
        const isOpen = open === key;
        const text = (isOpen ? verses.slice(0, MAX_VERSES) : verses.slice(0, 1)).map((v) => `${v.text.trim()} ﴿${v.number}﴾`).join(" ");
        const marked = isBookmarked(s, a);
        return (
          <Pressable
            onPress={() => setOpen(isOpen ? null : key)}
            accessibilityRole="button"
            accessibilityLabel={refOf(p)}
            style={[styles.card, paper.surface(isOpen ? "strong" : "soft")]}
          >
            <View style={styles.head}>
              <Text style={[styles.ref, { color: colors.gold }]}>{refOf(p)}</Text>
              <Ionicons name={isOpen ? "chevron-up" : "chevron-down"} size={16} color={colors.textMuted} />
            </View>
            <Text numberOfLines={isOpen ? undefined : 2} style={[styles.arabic, { color: colors.textPrimary, fontFamily: arabicFontFamily }]}>
              {text}
              {isOpen && verses.length > MAX_VERSES ? " …" : ""}
            </Text>
            {isOpen && (
              <View style={styles.actions}>
                <Pressable onPress={() => router.push({ pathname: "/surah/[id]", params: { id: String(s), verse: String(a) } })} accessibilityRole="button" style={[styles.primary, { backgroundColor: colors.gold }]}>
                  <Text style={{ color: colors.bgDark, fontWeight: "700", fontSize: 13 }}>افتح في السورة</Text>
                </Pressable>
                <Pressable onPress={() => toggleBookmark(s, a)} accessibilityRole="button" accessibilityLabel="تثبيت" style={[styles.icon, { borderColor: marked ? colors.gold : colors.border }]}>
                  <Ionicons name={marked ? "bookmark" : "bookmark-outline"} size={18} color={colors.gold} />
                </Pressable>
                <Pressable onPress={() => { playRange(s, a, b, 1, 0).catch(() => {}); }} accessibilityRole="button" accessibilityLabel="استماع" style={[styles.icon, { borderColor: colors.border }]}>
                  <Ionicons name="play-outline" size={18} color={colors.gold} />
                </Pressable>
                <Pressable onPress={() => router.push({ pathname: "/plan", params: { surah: String(s), from: String(a), to: String(b) } })} accessibilityRole="button" accessibilityLabel="أضف إلى خطة الحفظ" style={[styles.icon, { borderColor: colors.border }]}>
                  <Ionicons name="add-circle-outline" size={18} color={colors.gold} />
                </Pressable>
              </View>
            )}
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 12, paddingBottom: 60 },
  small: { fontSize: 12, textAlign: "auto" },
  chips: { gap: 6, paddingVertical: 4 },
  chip: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  card: { borderRadius: 12, padding: 12, gap: 6 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  ref: { fontSize: 13, fontWeight: "700" },
  arabic: { fontSize: 20, lineHeight: 40, textAlign: "auto", writingDirection: "rtl" },
  actions: { flexDirection: "row", gap: 6, marginTop: 4 },
  primary: { flex: 1, borderRadius: 10, minHeight: 44, alignItems: "center", justifyContent: "center" },
  icon: { width: 44, minHeight: 44, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
