import React, { useMemo } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { SURAHS } from "@/constants/quranData";
import { HIGHLIGHTS, useAnnotations } from "@/utils/annotations";

/** Every verse the reader highlighted or wrote a note on, newest first. */
export default function NotesScreen() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const { map, update } = useAnnotations();
  const items = useMemo(
    () =>
      Object.entries(map)
        .map(([key, a]) => {
          const [s, v] = key.split(":").map(Number);
          return { key, s, v, a };
        })
        .filter((x) => SURAHS[x.s - 1])
        .sort((x, y) => y.a.updatedAt - x.a.updatedAt),
    [map],
  );
  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="ملاحظاتي وتظليلاتي" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <FlatList
        data={items}
        keyExtractor={(x) => x.key}
        contentContainerStyle={styles.content}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textMuted }]}>
            لا توجد ملاحظات بعد. اضغط على أي آية في المصحف أو في السورة، ثم اكتب ملاحظة أو اختر لون التظليل.
          </Text>
        }
        renderItem={({ item }) => {
          const surah = SURAHS[item.s - 1];
          return (
            <Pressable
              onPress={() => router.push({ pathname: "/surah/[id]", params: { id: String(item.s), verse: String(item.v) } })}
              onLongPress={() => update(item.s, item.v, { note: null, color: null })}
              style={[styles.card, paper.surface("soft"), item.a.color && { borderRightWidth: 6, borderRightColor: HIGHLIGHTS[item.a.color].bg }]}
            >
              <Text style={[styles.ref, { color: colors.gold }]}>{surah.nameArabic} • {item.v}</Text>
              <Text numberOfLines={2} style={[styles.verse, { color: colors.textPrimary, fontFamily: arabicFontFamily }]}>
                {surah.verses[item.v - 1].text}
              </Text>
              {item.a.note ? <Text style={[styles.note, { color: colors.textSecondary }]}>{item.a.note}</Text> : null}
            </Pressable>
          );
        }}
        ListFooterComponent={items.length > 0 ? <Text style={[styles.hint, { color: colors.textMuted }]}>اضغط مطولًا على عنصر لحذفه</Text> : null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 14, gap: 10, paddingBottom: 60 },
  card: { padding: 14, borderRadius: 10, gap: 6 },
  ref: { fontSize: 14, fontWeight: "700", textAlign: "auto" },
  verse: { fontSize: 20, lineHeight: 34, textAlign: "auto" },
  note: { fontSize: 14, lineHeight: 22, textAlign: "auto" },
  empty: { textAlign: "center", marginTop: 60, lineHeight: 26, fontSize: 15 },
  hint: { textAlign: "center", fontSize: 12, marginTop: 8 },
});
