import React, { useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { useStored } from "@/utils/useStored";
import { localDay } from "@/utils/worship";
import { SURAHS } from "@/constants/quranData";
import { SESSIONS_KEY, nextSlip, suggestedGrade, summarise, type RecitationSession, type Slip } from "@/utils/sessions";

const surahName = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");
const MAX_VERSES = 60;

function Stepper({ label, value, min, max, onChange, display }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void; display?: string }) {
  const { colors } = useSettings();
  const paper = useSurface();
  const set = (n: number) => onChange(Math.max(min, Math.min(max, n)));
  return (
    <View style={[styles.stepper, paper.surface("soft")]}>
      <Text style={[styles.small, { color: colors.textMuted }]}>{label}</Text>
      <View style={styles.stepRow}>
        <Pressable onPress={() => set(value - 1)} onLongPress={() => set(value - 10)} hitSlop={8} accessibilityLabel={`أنقص ${label}`}>
          <Ionicons name="remove-circle-outline" size={24} color={colors.gold} />
        </Pressable>
        <Text style={[styles.stepVal, { color: colors.textPrimary }]} numberOfLines={1}>{display ?? value}</Text>
        <Pressable onPress={() => set(value + 1)} onLongPress={() => set(value + 10)} hitSlop={8} accessibilityLabel={`زد ${label}`}>
          <Ionicons name="add-circle-outline" size={24} color={colors.gold} />
        </Pressable>
      </View>
    </View>
  );
}

/** 78 + 79 — A listener marks slips word by word; sessions are kept with the teacher's name, grade and notes. */
export default function SessionsScreen() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const [sessions, setSessions] = useStored<RecitationSession[]>(SESSIONS_KEY, []);
  const [step, setStep] = useState<"list" | "setup" | "live" | "save">("list");
  const [surah, setSurah] = useState(67);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(10);
  const [marks, setMarks] = useState<Record<string, Slip>>({});
  const [teacher, setTeacher] = useState("");
  const [grade, setGrade] = useState<number | null>(null);
  const [notes, setNotes] = useState("");

  const n = SURAHS[surah - 1].versesCount;
  const verses = SURAHS[surah - 1].verses.slice(from - 1, Math.min(to, from + MAX_VERSES - 1));
  const sum = summarise(marks);
  const tint = (m?: Slip) => (m === "error" ? colors.error : m === "hesitation" ? colors.gold : undefined);

  const save = () => {
    const s: RecitationSession = {
      id: String(Date.now()), day: localDay(), surah, from, to: from + verses.length - 1,
      ...sum, teacher: teacher.trim() || undefined, grade: grade ?? undefined, notes: notes.trim() || undefined,
    };
    setSessions((prev) => [s, ...prev]);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setMarks({}); setNotes(""); setGrade(null); setStep("list");
  };
  const remove = (id: string) => {
    const doIt = () => setSessions((prev) => prev.filter((x) => x.id !== id));
    if (Platform.OS === "web") { if (window.confirm("حذف الجلسة؟")) doIt(); return; }
    Alert.alert("الجلسة", "حذف هذه الجلسة؟", [{ text: "لا" }, { text: "حذف", style: "destructive", onPress: doIt }]);
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="جلسات التسميع" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {step === "list" && (
          <>
            <Pressable onPress={() => setStep("setup")} accessibilityRole="button" style={[styles.primary, { backgroundColor: colors.gold }]}>
              <Ionicons name="add" size={20} color={colors.bgDark} />
              <Text style={[styles.primaryText, { color: colors.bgDark }]}>جلسة جديدة</Text>
            </Pressable>
            <Text style={[styles.small, { color: colors.textMuted }]}>
              يمسك المستمع الهاتف ويضغط على كل كلمة تردّد فيها القارئ (مرة) أو أخطأ (مرتين). يُحفظ تقرير كل جلسة هنا مع اسم الشيخ والتقييم.
            </Text>
            {sessions.length === 0 ? (
              <Text style={[styles.small, { color: colors.textSecondary, textAlign: "center", marginTop: 20 }]}>لا توجد جلسات بعد.</Text>
            ) : (
              sessions.map((s) => (
                <Pressable key={s.id} onLongPress={() => remove(s.id)} style={[styles.card, paper.surface("strong")]} accessibilityHint="اضغط مطولًا للحذف">
                  <View style={styles.row}>
                    <Text style={[styles.mid, { color: colors.textPrimary }]}>{surahName(s.surah)} {s.from}–{s.to}</Text>
                    <Text style={[styles.small, { color: colors.textMuted }]}>{s.day}</Text>
                  </View>
                  <Text style={[styles.small, { color: colors.textSecondary }]}>
                    {s.errors} خطأ • {s.hesitations} تردّد{s.grade !== undefined ? ` • ${s.grade}/10` : ""}{s.teacher ? ` • ${s.teacher}` : ""}
                  </Text>
                  {s.weakVerses.length > 0 && <Text style={[styles.small, { color: colors.gold }]}>آيات تحتاج مراجعة: {s.weakVerses.join("، ")}</Text>}
                  {s.notes ? <Text style={[styles.small, { color: colors.textPrimary }]}>{s.notes}</Text> : null}
                </Pressable>
              ))
            )}
          </>
        )}

        {step === "setup" && (
          <>
            <Stepper label="السورة" value={surah} min={1} max={114} display={`${surah}. ${surahName(surah)}`} onChange={(v) => { setSurah(v); setFrom(1); setTo(Math.min(10, SURAHS[v - 1].versesCount)); }} />
            <View style={styles.row}>
              <View style={{ flex: 1 }}><Stepper label="من الآية" value={from} min={1} max={n} onChange={(v) => { setFrom(v); setTo(Math.max(v, to)); }} /></View>
              <View style={{ flex: 1 }}><Stepper label="إلى الآية" value={to} min={from} max={Math.min(n, from + MAX_VERSES - 1)} onChange={setTo} /></View>
            </View>
            <Pressable onPress={() => { setMarks({}); setStep("live"); }} accessibilityRole="button" style={[styles.primary, { backgroundColor: colors.gold }]}>
              <Text style={[styles.primaryText, { color: colors.bgDark }]}>ابدأ الاستماع</Text>
            </Pressable>
          </>
        )}

        {step === "live" && (
          <>
            <View style={[styles.counter, paper.surface("strong")]}>
              <Text style={{ color: colors.error, fontWeight: "700" }}>{sum.errors} خطأ</Text>
              <Text style={{ color: colors.gold, fontWeight: "700" }}>{sum.hesitations} تردّد</Text>
              <Text style={[styles.small, { color: colors.textMuted }]}>اضغط الكلمة: تردّد ← خطأ ← إلغاء</Text>
            </View>
            <View style={[styles.card, paper.surface("strong")]}>
              {verses.map((v) => (
                <Text key={v.number} style={[styles.arabic, { color: colors.textPrimary, fontFamily: arabicFontFamily }]}>
                  {v.text.trim().split(/\s+/u).map((w, wi) => {
                    const key = `${v.number}:${wi}`;
                    const m = marks[key];
                    return (
                      <Text
                        key={wi}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setMarks((prev) => {
                            const next = { ...prev };
                            const s = nextSlip(prev[key]);
                            if (s) next[key] = s; else delete next[key];
                            return next;
                          });
                        }}
                        style={m ? { color: tint(m), textDecorationLine: "underline" } : undefined}
                      >
                        {w}{" "}
                      </Text>
                    );
                  })}
                  <Text style={{ color: colors.gold }}>﴿{v.number}﴾</Text>
                </Text>
              ))}
            </View>
            <Pressable onPress={() => { setGrade(suggestedGrade(sum.errors, sum.hesitations, verses.length)); setStep("save"); }} accessibilityRole="button" style={[styles.primary, { backgroundColor: colors.gold }]}>
              <Text style={[styles.primaryText, { color: colors.bgDark }]}>إنهاء الجلسة</Text>
            </Pressable>
          </>
        )}

        {step === "save" && (
          <>
            <View style={[styles.card, paper.surface("strong"), { alignItems: "center" }]}>
              <Text style={[styles.mid, { color: colors.textPrimary }]}>{surahName(surah)} {from}–{from + verses.length - 1}</Text>
              <Text style={[styles.small, { color: colors.textSecondary }]}>{sum.errors} خطأ • {sum.hesitations} تردّد</Text>
              {sum.weakVerses.length > 0 && <Text style={[styles.small, { color: colors.gold }]}>راجع الآيات: {sum.weakVerses.join("، ")}</Text>}
            </View>
            <Text style={[styles.label, { color: colors.gold }]}>التقييم من 10</Text>
            <View style={styles.wrap}>
              {Array.from({ length: 11 }, (_, i) => i).map((g) => (
                <Pressable key={g} onPress={() => setGrade(g)} style={[styles.gradeChip, { borderColor: grade === g ? colors.gold : colors.border, backgroundColor: grade === g ? colors.gold + "22" : "transparent" }]}>
                  <Text style={{ color: grade === g ? colors.gold : colors.textSecondary }}>{g}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput value={teacher} onChangeText={setTeacher} placeholder="اسم الشيخ أو المستمع (اختياري)" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.bgCard }]} textAlign="right" />
            <TextInput value={notes} onChangeText={setNotes} placeholder="ملاحظات الشيخ (اختياري)" placeholderTextColor={colors.textMuted} multiline style={[styles.input, { minHeight: 80, color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.bgCard }]} textAlign="right" />
            <View style={styles.row}>
              <Pressable onPress={save} style={[styles.primary, { flex: 1, backgroundColor: colors.gold }]} accessibilityRole="button">
                <Text style={[styles.primaryText, { color: colors.bgDark }]}>حفظ الجلسة</Text>
              </Pressable>
              <Pressable onPress={() => setStep("live")} style={[styles.primary, { flex: 1, borderWidth: 1, borderColor: colors.border }]} accessibilityRole="button">
                <Text style={{ color: colors.textSecondary }}>رجوع</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 12, gap: 12, paddingBottom: 60 },
  card: { borderRadius: 12, padding: 14, gap: 6 },
  row: { flexDirection: "row", gap: 10, justifyContent: "space-between", alignItems: "center" },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  small: { fontSize: 12, textAlign: "auto", lineHeight: 19 },
  mid: { fontSize: 15, fontWeight: "700", textAlign: "auto" },
  label: { fontSize: 14, fontWeight: "700", textAlign: "auto" },
  arabic: { fontSize: 23, lineHeight: 46, textAlign: "auto", writingDirection: "rtl" },
  primary: { flexDirection: "row", gap: 6, borderRadius: 12, minHeight: 48, alignItems: "center", justifyContent: "center" },
  primaryText: { fontSize: 15, fontWeight: "700" },
  stepper: { borderRadius: 10, padding: 10, gap: 4, alignItems: "center" },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  stepVal: { fontSize: 16, fontWeight: "700", minWidth: 40, textAlign: "center" },
  counter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderRadius: 12, padding: 12, gap: 8 },
  gradeChip: { borderWidth: 1, borderRadius: 16, minWidth: 40, minHeight: 36, alignItems: "center", justifyContent: "center" },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 15 },
});
