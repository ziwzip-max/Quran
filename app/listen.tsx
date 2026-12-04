import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { useAudio } from "@/contexts/AudioContext";
import { useBookmarks } from "@/contexts/BookmarksContext";
import { SURAHS } from "@/constants/quranData";
import { buildQuiz, snippet } from "@/utils/listenQuiz";

const ROUNDS = 10;

/** Listening quiz: hear a verse, then pick which one it was. */
export default function ListenScreen() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const { play, stop } = useAudio();
  const { blocks } = useBookmarks();
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [seed, setSeed] = useState(0);

  const quiz = useMemo(
    () => buildQuiz(ROUNDS, blocks.flatMap((b) => b.verses.map((v) => ({ surahNumber: b.surahNumber, verseNumber: v.number })))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seed],
  );
  const q = quiz[round];

  const listen = useCallback(() => {
    if (q) play(q.answer.surahNumber, q.answer.verseNumber).catch(() => {});
  }, [q, play]);

  useEffect(() => {
    if (q) listen();
    return () => { stop().catch(() => {}); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, seed]);

  const choose = (i: number) => {
    if (picked !== null || !q) return;
    setPicked(i);
    const ok = q.options[i] === q.answer;
    if (ok) setScore((s) => s + 1);
    Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
  };

  const next = () => {
    setPicked(null);
    setRound((r) => r + 1);
  };

  const restart = () => {
    setRound(0);
    setScore(0);
    setPicked(null);
    setSeed((s) => s + 1);
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="اختبار الاستماع" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <ScrollView contentContainerStyle={styles.content}>
        {!q ? (
          <View style={styles.center}>
            <Text style={[styles.big, { color: colors.gold }]}>{score} / {ROUNDS}</Text>
            <Text style={[styles.text, { color: colors.textSecondary }]}>{score >= 8 ? "ممتاز، سمعك قوي" : score >= 5 ? "جيد، واصل التدريب" : "استمع أكثر وأعد المحاولة"}</Text>
            <Pressable onPress={restart} style={[styles.primary, { backgroundColor: colors.gold }]} accessibilityRole="button">
              <Text style={[styles.primaryText, { color: colors.bgDark }]}>اختبار جديد</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={[styles.text, { color: colors.textMuted, textAlign: "center" }]}>السؤال {round + 1} من {ROUNDS}</Text>
            <Pressable onPress={listen} style={[styles.listen, { borderColor: colors.gold }]} accessibilityRole="button" accessibilityLabel="إعادة الاستماع">
              <Ionicons name="volume-high" size={30} color={colors.gold} />
              <Text style={{ color: colors.gold, fontSize: 15, fontWeight: "600" }}>اضغط لإعادة الاستماع</Text>
            </Pressable>
            <Text style={[styles.text, { color: colors.textSecondary, textAlign: "center" }]}>أي آية سمعتَ؟</Text>
            {q.options.map((o, i) => {
              const isAnswer = o === q.answer;
              const shown = picked !== null;
              const border = shown ? (isAnswer ? colors.success : i === picked ? colors.error : colors.border) : colors.border;
              return (
                <Pressable key={`${o.surahNumber}:${o.verseNumber}`} onPress={() => choose(i)} style={[styles.option, paper.surface("soft"), { borderColor: border, borderWidth: shown && (isAnswer || i === picked) ? 2 : 1 }]}>
                  <Text style={[styles.optionText, { color: colors.textPrimary, fontFamily: arabicFontFamily }]}>{snippet(o.text)}</Text>
                  {shown && isAnswer ? (
                    <Text style={[styles.ref, { color: colors.success }]}>{SURAHS[o.surahNumber - 1].nameArabic} • {o.verseNumber}</Text>
                  ) : null}
                </Pressable>
              );
            })}
            {picked !== null && (
              <Pressable onPress={next} style={[styles.primary, { backgroundColor: colors.gold }]} accessibilityRole="button">
                <Text style={[styles.primaryText, { color: colors.bgDark }]}>{round + 1 === ROUNDS ? "النتيجة" : "التالي"}</Text>
              </Pressable>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 14, gap: 12, paddingBottom: 60 },
  center: { alignItems: "center", gap: 14, paddingTop: 60 },
  big: { fontSize: 44, fontWeight: "700" },
  text: { fontSize: 15 },
  listen: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, borderWidth: 1, borderRadius: 12, paddingVertical: 18 },
  option: { padding: 14, borderRadius: 10, gap: 4 },
  optionText: { fontSize: 20, lineHeight: 34, textAlign: "auto" },
  ref: { fontSize: 13, fontWeight: "700", textAlign: "auto" },
  primary: { padding: 14, borderRadius: 10, alignItems: "center", alignSelf: "stretch" },
  primaryText: { fontSize: 16, fontWeight: "700" },
});
