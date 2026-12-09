import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useAudio } from "@/contexts/AudioContext";
import { useStored } from "@/utils/useStored";
import { SURAHS } from "@/constants/quranData";
import { KIDS_STARS_KEY } from "@/utils/profiles";

const KIDS_SURAHS = Array.from({ length: 37 }, (_, i) => 114 - i); // An-Nas → An-Naba
const PALETTE = ["#2E9E8F", "#E07A5F", "#3D85C6", "#8E6CC0", "#D9A21B", "#4CAF50"];
const STEPS = ["استمعت", "قرأت مع المصحف", "حفظت"];

const surahName = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");

export default function KidsScreen() {
  const { colors, arabicFontFamily } = useSettings();
  const { playRange } = useAudio();
  const [stars, setStars] = useStored<Record<string, number>>(KIDS_STARS_KEY, {});
  const [open, setOpen] = useState<number | null>(null);
  const total = Object.values(stars).reduce((a, b) => a + b, 0);
  const memorised = Object.values(stars).filter((s) => s >= 3).length;

  const give = (s: number, n: number) => {
    const cur = stars[String(s)] ?? 0;
    const next = cur === n ? n - 1 : n;
    if (next > cur) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setStars({ ...stars, [String(s)]: next });
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="ركن الأطفال" titleFont="IBMPlexSansArabic_400Regular" titleSize={20}
        right={<Pressable onPress={() => router.push("/profiles")} hitSlop={10} accessibilityRole="button" accessibilityLabel="الملفات الشخصية"><Ionicons name="people-outline" size={22} color={colors.gold} /></Pressable>} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.hero, { backgroundColor: "#F4C542" }]}>
          <Text style={styles.heroStars}>⭐ {total}</Text>
          <Text style={styles.heroText}>حفظت {memorised} من {KIDS_SURAHS.length} سورة</Text>
          <Pressable onPress={() => router.push({ pathname: "/drill", params: { mode: "surah" } })} accessibilityRole="button" style={styles.heroBtn}>
            <Ionicons name="game-controller-outline" size={20} color="#5B3A00" />
            <Text style={styles.heroBtnText}>العب: من أيّ سورة؟</Text>
          </Pressable>
        </View>
        <View style={styles.grid}>
          {KIDS_SURAHS.map((s, i) => {
            const st = stars[String(s)] ?? 0;
            const bg = PALETTE[i % PALETTE.length];
            const expanded = open === s;
            const count = SURAHS[s - 1].verses.length;
            return (
              <View key={s} style={[styles.cardWrap, expanded && styles.cardWide]}>
                <Pressable onPress={() => setOpen(expanded ? null : s)} accessibilityRole="button" accessibilityLabel={`سورة ${surahName(s)}، ${st} نجوم`}
                  style={[styles.card, { backgroundColor: bg }]}>
                  <Text style={[styles.name, { fontFamily: arabicFontFamily }]}>{surahName(s)}</Text>
                  <Text style={styles.stars}>{"★".repeat(st)}<Text style={{ opacity: 0.35 }}>{"★".repeat(3 - st)}</Text></Text>
                </Pressable>
                {expanded && (
                  <View style={[styles.panel, { backgroundColor: colors.bgCard, borderColor: bg }]}>
                    <View style={styles.row}>
                      <Pressable onPress={() => { playRange(s, 1, count, 1, 0).catch(() => {}); }} accessibilityRole="button" style={[styles.big, { backgroundColor: bg }]}>
                        <Ionicons name="play" size={22} color="#fff" />
                        <Text style={styles.bigText}>استمع</Text>
                      </Pressable>
                      <Pressable onPress={() => { playRange(s, 1, count, 3, 3).catch(() => {}); }} accessibilityRole="button" style={[styles.big, { backgroundColor: bg }]}>
                        <Ionicons name="repeat" size={22} color="#fff" />
                        <Text style={styles.bigText}>كرّر 3 مرات</Text>
                      </Pressable>
                      <Pressable onPress={() => router.push({ pathname: "/surah/[id]", params: { id: String(s) } })} accessibilityRole="button" style={[styles.big, { backgroundColor: bg }]}>
                        <Ionicons name="book" size={22} color="#fff" />
                        <Text style={styles.bigText}>اقرأ</Text>
                      </Pressable>
                    </View>
                    {STEPS.map((label, k) => (
                      <Pressable key={label} onPress={() => give(s, k + 1)} accessibilityRole="checkbox" accessibilityState={{ checked: st >= k + 1 }} style={[styles.step, { borderColor: st >= k + 1 ? "#E9A23B" : colors.border }]}>
                        <Text style={{ fontSize: 22 }}>{st >= k + 1 ? "⭐" : "☆"}</Text>
                        <Text style={[styles.stepText, { color: colors.textPrimary }]}>{label}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 12, gap: 12, paddingBottom: 60 },
  hero: { borderRadius: 20, padding: 18, alignItems: "center", gap: 6 },
  heroStars: { fontSize: 34, fontWeight: "800", color: "#5B3A00" },
  heroText: { fontSize: 16, color: "#5B3A00" },
  heroBtn: { flexDirection: "row", gap: 6, alignItems: "center", backgroundColor: "#FFF3C4", borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, marginTop: 4 },
  heroBtnText: { fontSize: 15, fontWeight: "700", color: "#5B3A00" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  cardWrap: { width: "31%", flexGrow: 1 },
  cardWide: { width: "100%" },
  card: { borderRadius: 18, paddingVertical: 18, alignItems: "center", gap: 4 },
  name: { color: "#fff", fontSize: 22, lineHeight: 40 },
  stars: { color: "#FFE08A", fontSize: 18, letterSpacing: 2 },
  panel: { borderWidth: 2, borderRadius: 18, padding: 12, gap: 8, marginTop: 6 },
  row: { flexDirection: "row", gap: 8 },
  big: { flex: 1, borderRadius: 14, paddingVertical: 12, alignItems: "center", gap: 4 },
  bigText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  step: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 2, borderRadius: 14, padding: 10 },
  stepText: { fontSize: 17, fontWeight: "700" },
});
