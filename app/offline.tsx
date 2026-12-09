import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useAudio, isSurahOffline, clearOfflineAudio } from "@/contexts/AudioContext";
import { useBookmarks } from "@/contexts/BookmarksContext";
import { useMastery } from "@/contexts/MasteryContext";
import { useSurface } from "@/utils/useSurface";
import { RECITERS_LIST } from "@/constants/themes";
import { SURAHS } from "@/constants/quranData";

const surahName = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const surahsOf = (keys: string[]) => [...new Set(keys.map((k) => Number(k.split(":")[0])).filter((n) => n >= 1 && n <= 114))].sort((a, b) => a - b);

export default function OfflineScreen() {
  const { colors, reciterId } = useSettings();
  const paper = useSurface();
  const { downloadSurah, downloadProgress } = useAudio();
  const { bookmarks } = useBookmarks();
  const { masteryMap } = useMastery();
  const [have, setHave] = useState<Set<number>>(new Set());
  const [queue, setQueue] = useState<number[]>([]);
  const cancel = useRef(false);
  const reciter = RECITERS_LIST.find((r) => r.id === reciterId);

  const refresh = useCallback(async () => {
    const out = new Set<number>();
    for (let s = 1; s <= 114; s++) if (await isSurahOffline(reciterId, s)) out.add(s);
    setHave(out);
  }, [reciterId]);
  useEffect(() => { refresh(); }, [refresh]);

  const presets: { label: string; icon: keyof typeof Ionicons.glyphMap; list: number[] }[] = [
    { label: "جزء عمّ", icon: "albums-outline", list: range(78, 114) },
    { label: "السور التي أحفظها", icon: "school-outline", list: surahsOf(Object.keys(masteryMap).filter((k) => (masteryMap[k] ?? 0) > 0)) },
    { label: "سور المحفوظات", icon: "bookmark-outline", list: surahsOf(Object.keys(bookmarks).filter((k) => bookmarks[k])) },
    { label: "سور مختارة: الكهف، يس، الملك، الواقعة، الرحمن", icon: "star-outline", list: [18, 36, 55, 56, 67] },
    { label: "القرآن كاملًا", icon: "library-outline", list: range(1, 114) },
  ];

  const run = async (list: number[]) => {
    const todo = list.filter((s) => !have.has(s));
    if (!todo.length) return;
    cancel.current = false;
    setQueue(todo);
    for (const s of todo) {
      if (cancel.current) break;
      await downloadSurah(s);
      if (await isSurahOffline(reciterId, s)) setHave((h) => new Set(h).add(s));
      setQueue((q) => q.filter((x) => x !== s));
    }
    setQueue([]);
  };

  const clear = () => {
    const go = async () => { await clearOfflineAudio(); await refresh(); };
    if (Platform.OS === "web") { go(); return; }
    Alert.alert("حذف التلاوات المحمّلة", "ستُحذف كل التلاوات من الجهاز، ويمكنك تحميلها مجددًا.", [
      { text: "إلغاء", style: "cancel" },
      { text: "حذف", style: "destructive", onPress: go },
    ]);
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="الاستماع دون إنترنت" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <ScrollView contentContainerStyle={styles.content}>
        {Platform.OS === "web" ? (
          <View style={[styles.card, paper.surface("soft")]}>
            <Text style={[styles.body, { color: colors.textSecondary }]}>التحميل متاح في تطبيق أندرويد. في المتصفح تُشغَّل التلاوة من الإنترنت.</Text>
          </View>
        ) : (
          <>
            <View style={[styles.card, paper.surface("strong")]}>
              <Text style={[styles.title, { color: colors.textPrimary }]}>القارئ: {reciter?.labelAr ?? reciterId}</Text>
              <Text style={[styles.body, { color: colors.textSecondary }]}>محمّل على الجهاز: {have.size} من 114 سورة. التحميل للقارئ المختار في الإعدادات.</Text>
              {queue.length > 0 && (
                <View style={styles.row}>
                  <Text style={[styles.body, { color: colors.gold, flex: 1 }]}>
                    جارٍ التحميل: {surahName(queue[0])}{downloadProgress ? ` ${Math.round(downloadProgress.percent)}%` : ""} · بقي {queue.length}
                  </Text>
                  <Pressable onPress={() => { cancel.current = true; }} accessibilityRole="button" style={[styles.small, { borderColor: colors.error }]}>
                    <Text style={{ color: colors.error }}>إيقاف</Text>
                  </Pressable>
                </View>
              )}
            </View>
            {presets.map((p) => {
              const missing = p.list.filter((s) => !have.has(s)).length;
              const busy = queue.length > 0;
              return (
                <Pressable key={p.label} disabled={busy || !p.list.length || !missing} onPress={() => run(p.list)} accessibilityRole="button"
                  style={[styles.card, styles.row, paper.surface("soft"), { opacity: busy || !p.list.length ? 0.6 : 1 }]}>
                  <Ionicons name={p.icon} size={22} color={colors.gold} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.title, { color: colors.textPrimary }]}>{p.label}</Text>
                    <Text style={[styles.body, { color: colors.textMuted }]}>
                      {!p.list.length ? "لا شيء بعد" : missing ? `${p.list.length - missing}/${p.list.length} محمّلة` : "محمّلة كلها"}
                    </Text>
                  </View>
                  <Ionicons name={missing || !p.list.length ? "cloud-download-outline" : "checkmark-circle"} size={22} color={missing ? colors.textMuted : colors.success} />
                </Pressable>
              );
            })}
            <View style={[styles.card, paper.surface("soft")]}>
              <Text style={[styles.title, { color: colors.textPrimary }]}>السور المحمّلة</Text>
              <View style={styles.wrap}>
                {[...have].sort((a, b) => a - b).map((s) => (
                  <Text key={s} style={[styles.chip, { color: colors.textSecondary, borderColor: colors.border }]}>{surahName(s)}</Text>
                ))}
                {!have.size && <Text style={[styles.body, { color: colors.textMuted }]}>لا شيء بعد.</Text>}
              </View>
              {have.size > 0 && (
                <Pressable onPress={clear} accessibilityRole="button" style={[styles.small, { borderColor: colors.error, alignSelf: "flex-start" }]}>
                  <Text style={{ color: colors.error }}>حذف الكل</Text>
                </Pressable>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 12, gap: 10, paddingBottom: 60 },
  card: { borderRadius: 12, padding: 14, gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  title: { fontSize: 16, fontWeight: "700", textAlign: "auto" },
  body: { fontSize: 13, lineHeight: 21, textAlign: "auto" },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, fontSize: 12 },
  small: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
});
