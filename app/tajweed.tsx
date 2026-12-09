import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { useStored } from "@/utils/useStored";
import { SURAHS } from "@/constants/quranData";
import { TAJWEED_RULES, type TajweedRule } from "@/utils/tajweed";
import { LESSON_ORDER, TAJWEED_LEARNT_KEY, ruleExamples, ruleLabel, ruleQuestion, type RuleExample, type RuleQuestion } from "@/utils/tajweedLessons";

const surahName = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");

function Example({ ex, font }: { ex: RuleExample; font: string | undefined }) {
  const { colors } = useSettings();
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/surah/[id]", params: { id: String(ex.surah), verse: String(ex.verse) } })}
      accessibilityRole="button"
      style={[styles.example, { borderTopColor: colors.border }]}
    >
      <Text style={[styles.arabic, { color: colors.textPrimary, fontFamily: font }]}>
        {ex.segments.map((g, i) => (
          <Text key={i} style={g.rule ? { color: TAJWEED_RULES[g.rule].color, fontWeight: "700" } : undefined}>{g.text}</Text>
        ))}
      </Text>
      <Text style={[styles.small, { color: colors.gold }]}>{surahName(ex.surah)} {ex.verse}</Text>
    </Pressable>
  );
}

function Quiz({ font }: { font: string | undefined }) {
  const { colors } = useSettings();
  const paper = useSurface();
  const [q, setQ] = useState<RuleQuestion>(() => ruleQuestion());
  const [picked, setPicked] = useState<TajweedRule | null>(null);
  const [score, setScore] = useState({ ok: 0, total: 0 });
  const choose = (r: TajweedRule) => {
    if (picked) return;
    setPicked(r);
    const ok = r === q.answer;
    Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
    setScore((s) => ({ ok: s.ok + (ok ? 1 : 0), total: s.total + 1 }));
  };
  return (
    <View style={[styles.card, paper.surface("strong")]}>
      <View style={styles.row}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>ما الحكم الملوَّن؟</Text>
        <Text style={[styles.small, { color: colors.textMuted }]}>{score.ok}/{score.total}</Text>
      </View>
      <Text style={[styles.arabic, { color: colors.textPrimary, fontFamily: font }]}>
        {q.example.segments.map((g, i) => (
          <Text key={i} style={g.rule ? { color: colors.gold, fontWeight: "700", backgroundColor: colors.gold + "30" } : undefined}>{g.text}</Text>
        ))}
      </Text>
      <View style={styles.choices}>
        {q.choices.map((r) => {
          const state = !picked ? "idle" : r === q.answer ? "right" : r === picked ? "wrong" : "idle";
          const border = state === "right" ? colors.success : state === "wrong" ? colors.error : colors.border;
          return (
            <Pressable key={r} onPress={() => choose(r)} accessibilityRole="button" style={[styles.choice, { borderColor: border, backgroundColor: state === "idle" ? "transparent" : border + "22" }]}>
              <Text style={{ color: colors.textPrimary, fontSize: 15 }}>{ruleLabel(r)}</Text>
            </Pressable>
          );
        })}
      </View>
      {picked && (
        <>
          <Text style={[styles.small, { color: colors.textSecondary }]}>{TAJWEED_RULES[q.answer].description}</Text>
          <Pressable onPress={() => { setQ(ruleQuestion()); setPicked(null); }} accessibilityRole="button" style={[styles.primary, { backgroundColor: colors.gold }]}>
            <Text style={[styles.primaryText, { color: colors.bgDark }]}>سؤال آخر</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

export default function TajweedScreen() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const [learnt, setLearnt] = useStored<string[]>(TAJWEED_LEARNT_KEY, []);
  const [open, setOpen] = useState<TajweedRule | null>(null);
  const [tab, setTab] = useState<"lessons" | "quiz">("lessons");
  const toggleLearnt = (r: TajweedRule) => setLearnt(learnt.includes(r) ? learnt.filter((x) => x !== r) : [...learnt, r]);

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="دروس التجويد" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <View style={styles.tabs}>
        {([["lessons", `الدروس ${learnt.length}/${LESSON_ORDER.length}`], ["quiz", "اختبر نفسك"]] as const).map(([k, label]) => (
          <Pressable key={k} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }}
            style={[styles.tab, { borderColor: tab === k ? colors.gold : colors.border, backgroundColor: tab === k ? colors.gold + "22" : "transparent" }]}>
            <Text style={{ color: tab === k ? colors.gold : colors.textSecondary }}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {tab === "quiz" ? <Quiz font={arabicFontFamily} /> : LESSON_ORDER.map((r, i) => {
          const info = TAJWEED_RULES[r];
          const expanded = open === r;
          const done = learnt.includes(r);
          return (
            <View key={r} style={[styles.card, paper.surface("soft")]}>
              <Pressable onPress={() => setOpen(expanded ? null : r)} style={styles.row} accessibilityRole="button" accessibilityState={{ expanded }}>
                <View style={[styles.num, { backgroundColor: info.color }]}><Text style={styles.numText}>{i + 1}</Text></View>
                <Text style={[styles.title, { color: colors.textPrimary, flex: 1 }]}>{info.label}</Text>
                {done && <Ionicons name="checkmark-circle" size={18} color={colors.success} />}
                <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
              </Pressable>
              {expanded && (
                <>
                  <Text style={[styles.body, { color: colors.textSecondary }]}>{info.description}</Text>
                  <Text style={[styles.body, { color: colors.textPrimary }]}>
                    <Text style={{ color: colors.gold, fontWeight: "700" }}>كيف تنطقه: </Text>{info.howTo}
                  </Text>
                  <Text style={[styles.body, { color: colors.textPrimary }]}>
                    <Text style={{ color: colors.gold, fontWeight: "700" }}>أمثلة: </Text>{info.example}
                  </Text>
                  <Text style={[styles.small, { color: colors.textMuted }]}>من المصحف (الحكم ملوَّن، اضغط لفتح الآية):</Text>
                  {ruleExamples(r, 3).map((ex) => <Example key={`${ex.surah}:${ex.verse}`} ex={ex} font={arabicFontFamily} />)}
                  <Pressable onPress={() => toggleLearnt(r)} accessibilityRole="button" style={[styles.primary, { backgroundColor: done ? "transparent" : colors.gold, borderWidth: 1, borderColor: colors.gold }]}>
                    <Ionicons name={done ? "refresh" : "checkmark"} size={18} color={done ? colors.gold : colors.bgDark} />
                    <Text style={[styles.primaryText, { color: done ? colors.gold : colors.bgDark }]}>{done ? "أعد الدرس" : "تعلّمت هذا الحكم"}</Text>
                  </Pressable>
                </>
              )}
            </View>
          );
        })}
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
  row: { flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "space-between" },
  num: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  numText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  title: { fontSize: 17, fontWeight: "700", textAlign: "auto" },
  body: { fontSize: 14, lineHeight: 23, textAlign: "auto" },
  small: { fontSize: 12, textAlign: "auto" },
  arabic: { fontSize: 23, lineHeight: 46, textAlign: "auto", writingDirection: "rtl" },
  example: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6, gap: 2 },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: { flexBasis: "47%", flexGrow: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 12, alignItems: "center" },
  primary: { flexDirection: "row", gap: 6, borderRadius: 12, minHeight: 46, alignItems: "center", justifyContent: "center" },
  primaryText: { fontSize: 15, fontWeight: "700" },
});
