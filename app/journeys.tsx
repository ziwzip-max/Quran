import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useAudio } from "@/contexts/AudioContext";
import { useSurface } from "@/utils/useSurface";
import { useStored } from "@/utils/useStored";
import { SURAHS } from "@/constants/quranData";
import { JOURNEYS, JOURNEYS_KEY, type Journey } from "@/constants/journeys";

const surahName = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");
type Done = Record<string, number[]>;
/** Arabic count of stations: محطة واحدة، محطتان، 3–10 محطات، 11+ محطة. */
const stations = (n: number) => (n === 1 ? "محطة واحدة" : n === 2 ? "محطتان" : n <= 10 ? `${n} محطات` : `${n} محطة`);

function JourneyView({ j, done, setDone, onBack }: { j: Journey; done: number[]; setDone: (d: number[]) => void; onBack: () => void }) {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const { playRange } = useAudio();
  const firstOpen = j.steps.findIndex((_, i) => !done.includes(i));
  const [open, setOpen] = useState<number | null>(firstOpen === -1 ? null : firstOpen);
  const mark = (i: number) => {
    const next = done.includes(i) ? done.filter((x) => x !== i) : [...done, i];
    setDone(next);
    if (!done.includes(i)) {
      const after = j.steps.findIndex((_, k) => k > i && !next.includes(k));
      setOpen(after === -1 ? null : after);
    }
  };
  return (
    <>
      <Pressable onPress={onBack} accessibilityRole="button" style={styles.back}>
        <Ionicons name="arrow-forward" size={18} color={colors.gold} />
        <Text style={{ color: colors.gold }}>كل القصص</Text>
      </Pressable>
      <Text style={[styles.h1, { color: colors.textPrimary }]}>{j.title}</Text>
      <Text style={[styles.small, { color: colors.textMuted }]}>قرأت {done.length} من {stations(j.steps.length)}</Text>
      {j.steps.map((st, i) => {
        const expanded = open === i;
        const isDone = done.includes(i);
        const verses = SURAHS[st.surah - 1].verses.slice(st.from - 1, st.to);
        return (
          <View key={i} style={[styles.card, paper.surface(expanded ? "strong" : "soft")]}>
            <Pressable onPress={() => setOpen(expanded ? null : i)} accessibilityRole="button" accessibilityState={{ expanded }} style={styles.row}>
              <View style={[styles.dot, { borderColor: colors.gold, backgroundColor: isDone ? colors.gold : "transparent" }]}>
                {isDone ? <Ionicons name="checkmark" size={14} color={colors.bgDark} /> : <Text style={{ color: colors.gold, fontSize: 12 }}>{i + 1}</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: colors.textPrimary }]}>{st.title}</Text>
                <Text style={[styles.small, { color: colors.textMuted }]}>{surahName(st.surah)} {st.from}–{st.to}</Text>
              </View>
              <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
            </Pressable>
            {expanded && (
              <>
                <Text style={[styles.arabic, { color: colors.textPrimary, fontFamily: arabicFontFamily }]}>
                  {verses.map((v) => `${v.text.trim()} ﴿${v.number}﴾ `).join("")}
                </Text>
                <View style={styles.actions}>
                  <Pressable onPress={() => mark(i)} accessibilityRole="button" style={[styles.primary, { backgroundColor: isDone ? "transparent" : colors.gold, borderColor: colors.gold }]}>
                    <Text style={{ color: isDone ? colors.gold : colors.bgDark, fontWeight: "700" }}>{isDone ? "إلغاء القراءة" : "قرأتها"}</Text>
                  </Pressable>
                  <Pressable onPress={() => { playRange(st.surah, st.from, st.to, 1, 0).catch(() => {}); }} accessibilityRole="button" accessibilityLabel="استماع" style={[styles.icon, { borderColor: colors.border }]}>
                    <Ionicons name="play" size={18} color={colors.gold} />
                  </Pressable>
                  <Pressable onPress={() => router.push({ pathname: "/surah/[id]", params: { id: String(st.surah), verse: String(st.from) } })} accessibilityRole="button" accessibilityLabel="افتح في السورة" style={[styles.icon, { borderColor: colors.border }]}>
                    <Ionicons name="book-outline" size={18} color={colors.gold} />
                  </Pressable>
                </View>
              </>
            )}
          </View>
        );
      })}
    </>
  );
}

export default function JourneysScreen() {
  const { colors } = useSettings();
  const paper = useSurface();
  const [done, setDone] = useStored<Done>(JOURNEYS_KEY, {});
  const [current, setCurrent] = useState<string | null>(null);
  const j = JOURNEYS.find((x) => x.id === current);

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="قصص الأنبياء" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <ScrollView contentContainerStyle={styles.content}>
        {j ? (
          <JourneyView j={j} done={done[j.id] ?? []} setDone={(d) => setDone({ ...done, [j.id]: d })} onBack={() => setCurrent(null)} />
        ) : (
          <>
            <Text style={[styles.small, { color: colors.textSecondary }]}>رحلات في القرآن: اقرأ القصة محطةً بعد محطة، من السور التي رويت فيها.</Text>
            {JOURNEYS.map((x) => {
              const n = (done[x.id] ?? []).length;
              const pct = n / x.steps.length;
              return (
                <Pressable key={x.id} onPress={() => setCurrent(x.id)} accessibilityRole="button" style={[styles.card, paper.surface("soft")]}>
                  <View style={styles.row}>
                    <Ionicons name={x.icon as keyof typeof Ionicons.glyphMap} size={22} color={colors.gold} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.title, { color: colors.textPrimary }]}>{x.title}</Text>
                      <Text style={[styles.small, { color: colors.textMuted }]}>
                        {stations(x.steps.length)}{n ? ` · قرأت ${n}` : ""}
                      </Text>
                    </View>
                    {pct === 1 ? <Ionicons name="checkmark-circle" size={20} color={colors.success} /> : <Ionicons name="chevron-back" size={18} color={colors.textMuted} />}
                  </View>
                  {n > 0 && pct < 1 && (
                    <View style={[styles.bar, { backgroundColor: colors.border }]}>
                      <View style={{ width: `${pct * 100}%`, height: "100%", backgroundColor: colors.gold, borderRadius: 2 }} />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 12, gap: 10, paddingBottom: 60 },
  card: { borderRadius: 12, padding: 14, gap: 10 },
  row: { flexDirection: "row", gap: 10, alignItems: "center" },
  h1: { fontSize: 20, fontWeight: "700", textAlign: "auto" },
  title: { fontSize: 16, fontWeight: "700", textAlign: "auto" },
  small: { fontSize: 12, textAlign: "auto", lineHeight: 19 },
  arabic: { fontSize: 22, lineHeight: 44, textAlign: "auto", writingDirection: "rtl" },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  actions: { flexDirection: "row", gap: 8 },
  primary: { flex: 1, borderWidth: 1, borderRadius: 12, minHeight: 44, alignItems: "center", justifyContent: "center" },
  icon: { width: 44, height: 44, borderWidth: 1, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  back: { flexDirection: "row", gap: 6, alignItems: "center", alignSelf: "flex-start" },
  bar: { height: 4, borderRadius: 2, overflow: "hidden" },
});
