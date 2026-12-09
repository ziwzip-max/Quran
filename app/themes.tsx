import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { SURAHS } from "@/constants/quranData";
import { NAMES_OF_ALLAH, THEMES_INDEX } from "@/constants/themesIndex";
import { NAME_MEANINGS } from "@/constants/namesMeanings";
import { namesQuestion, type NamesQuestion } from "@/utils/namesQuiz";

const surahName = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");

function NamesQuiz() {
  const { colors } = useSettings();
  const paper = useSurface();
  const [q, setQ] = useState<NamesQuestion>(() => namesQuestion());
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState({ ok: 0, total: 0 });
  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    setScore((s) => ({ ok: s.ok + (i === q.answer ? 1 : 0), total: s.total + 1 }));
  };
  return (
    <View style={[styles.quiz, paper.surface("strong")]}>
      <View style={styles.head}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>أيّ اسم معناه:</Text>
        <Text style={[styles.small, { color: colors.textMuted }]}>{score.ok}/{score.total}</Text>
      </View>
      <Text style={[styles.question, { color: colors.gold }]}>«{NAME_MEANINGS[q.answer]}»</Text>
      <View style={styles.grid}>
        {q.choices.map((i) => {
          const state = picked === null ? "idle" : i === q.answer ? "right" : i === picked ? "wrong" : "idle";
          const border = state === "right" ? colors.success : state === "wrong" ? colors.error : colors.border;
          return (
            <Pressable key={i} onPress={() => choose(i)} accessibilityRole="button"
              style={[styles.choice, { borderColor: border, backgroundColor: state === "idle" ? "transparent" : border + "22" }]}>
              <Text style={[styles.nameText, { color: colors.textPrimary }]}>{NAMES_OF_ALLAH[i]}</Text>
            </Pressable>
          );
        })}
      </View>
      {picked !== null && (
        <Pressable onPress={() => { setQ(namesQuestion()); setPicked(null); }} accessibilityRole="button" style={[styles.next, { backgroundColor: colors.gold }]}>
          <Text style={{ color: colors.bgDark, fontWeight: "700", fontSize: 15 }}>سؤال آخر</Text>
        </Pressable>
      )}
    </View>
  );
}

export default function ThemesScreen() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const params = useLocalSearchParams<{ open?: string; tab?: string }>();
  const [tab, setTab] = useState<"themes" | "names" | "quiz">(params.tab === "names" ? "names" : "themes");
  const [open, setOpen] = useState<string | null>(typeof params.open === "string" ? params.open : null);
  const [flipped, setFlipped] = useState<number | null>(null);

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="المواضيع والأسماء الحسنى" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <View style={styles.tabs}>
        {([["themes", "مواضيع القرآن"], ["names", "الأسماء الحسنى"], ["quiz", "اختبار الأسماء"]] as const).map(([k, label]) => (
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
          <>
            <Text style={[styles.small, { color: colors.textMuted, textAlign: "auto" }]}>اضغط على الاسم لترى معناه.</Text>
            <View style={styles.grid}>
              {NAMES_OF_ALLAH.map((n, i) => {
                const shown = flipped === i;
                return (
                  <Pressable key={n} onPress={() => setFlipped(shown ? null : i)} accessibilityRole="button" accessibilityLabel={`${n}: ${NAME_MEANINGS[i]}`}
                    style={[styles.name, shown ? styles.nameOpen : null, paper.surface(shown ? "strong" : "soft"), shown ? { borderColor: colors.gold, borderWidth: 1 } : null]}>
                    <Text style={[styles.tiny, { color: colors.textMuted }]}>{i + 1}</Text>
                    <Text style={[styles.nameText, { color: shown ? colors.gold : colors.textPrimary }]}>{n}</Text>
                    {shown && <Text style={[styles.meaning, { color: colors.textSecondary }]}>{NAME_MEANINGS[i]}</Text>}
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
        {tab === "quiz" && <NamesQuiz />}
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
  nameOpen: { width: "100%", paddingHorizontal: 12 },
  meaning: { fontSize: 14, lineHeight: 22, textAlign: "center" },
  quiz: { borderRadius: 12, padding: 14, gap: 12 },
  question: { fontSize: 17, lineHeight: 28, textAlign: "center", fontWeight: "700" },
  choice: { width: "47%", flexGrow: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 12, alignItems: "center" },
  next: { borderRadius: 12, minHeight: 46, alignItems: "center", justifyContent: "center" },
  nameText: { fontSize: 19, fontFamily: "NotoNaskhArabic_400Regular" },
});
