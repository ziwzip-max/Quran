import React, { useMemo, useState } from "react";
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useMastery } from "@/contexts/MasteryContext";
import { useSurface } from "@/utils/useSurface";
import { useStored } from "@/utils/useStored";
import { SURAHS } from "@/constants/quranData";
import { MEM_PLAN_KEY, formatPortion, learntCount, localDay, planLabel, planPortions, planStatus, planVerses, type MemPlan } from "@/utils/memPlan";

const surahName = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");
const WEEK_CHOICES = [1, 2, 4, 8, 12, 26, 52];
const WEEKDAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

function SurahPicker({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const { colors } = useSettings();
  const paper = useSurface();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={[styles.picker, paper.surface("soft")]} accessibilityRole="button" accessibilityLabel={`${label}: ${surahName(value)}`}>
        <Text style={[styles.small, { color: colors.textMuted }]}>{label}</Text>
        <Text style={[styles.pickerValue, { color: colors.textPrimary }]}>{value}. {surahName(value)}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <View style={[styles.sheet, { backgroundColor: colors.bgCard }]}>
            <ScrollView>
              {SURAHS.map((s) => (
                <Pressable key={s.number} onPress={() => { onChange(s.number); setOpen(false); }} style={[styles.option, { borderBottomColor: colors.border }]}>
                  <Text style={{ color: s.number === value ? colors.gold : colors.textPrimary, fontSize: 16 }}>
                    {s.number}. {surahName(s.number)} <Text style={{ color: colors.textMuted, fontSize: 12 }}>({s.versesCount})</Text>
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

export default function PlanScreen() {
  const { colors } = useSettings();
  const paper = useSurface();
  const { masteryMap } = useMastery();
  const [plan, setPlan, loaded] = useStored<MemPlan | null>(MEM_PLAN_KEY, null);
  const params = useLocalSearchParams<{ surah?: string; from?: string; to?: string }>();
  const [draft, setDraft] = useState<MemPlan>(() => {
    const s = Number(params.surah);
    if (s >= 1 && s <= 114) {
      const from = Number(params.from) || 1;
      const to = Number(params.to) || from;
      return { fromSurah: s, toSurah: s, fromVerse: from, toVerse: to, weeks: 1, restDays: [5], start: localDay() };
    }
    return { fromSurah: 78, toSurah: 78, weeks: 4, restDays: [5], start: localDay() };
  });
  const setVerse = (k: "fromVerse" | "toVerse", delta: number) => {
    const max = k === "fromVerse" ? SURAHS[draft.fromSurah - 1].versesCount : SURAHS[draft.toSurah - 1].versesCount;
    const cur = draft[k] ?? (k === "fromVerse" ? 1 : max);
    setDraft({ ...draft, [k]: Math.max(1, Math.min(max, cur + delta)) });
  };

  const status = useMemo(() => (plan ? planStatus(plan) : null), [plan]);
  const learnt = plan ? learntCount(plan, masteryMap) : 0;
  const draftVerses = planVerses(draft).length;
  const draftDays = planPortions(draft).length;

  if (!loaded) return <View style={[styles.fill, { backgroundColor: colors.bgDark }]} />;

  const stop = () => {
    const doIt = () => setPlan(null);
    if (Platform.OS === "web") { if (window.confirm("إلغاء خطة الحفظ؟")) doIt(); return; }
    Alert.alert("خطة الحفظ", "إلغاء الخطة الحالية؟", [{ text: "لا" }, { text: "نعم", style: "destructive", onPress: doIt }]);
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="خطة الحفظ" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <ScrollView contentContainerStyle={styles.content}>
        {plan && status ? (
          <>
            {params.surah ? (
              <Text style={[styles.small, { color: colors.gold }]}>لديك خطة جارية. ألغها أولًا لبدء خطة للآيات المختارة.</Text>
            ) : null}
            <View style={[styles.card, paper.surface("soft")]}>
              <Text style={[styles.small, { color: colors.textSecondary }]}>
                {planLabel(plan)} • {plan.weeks} أسابيع • تنتهي {status.endDay}
              </Text>
              <Text style={[styles.label, { color: colors.textMuted }]}>ورد اليوم</Text>
              {status.today ? (
                <Pressable
                  onPress={() => router.push({ pathname: "/surah/[id]", params: { id: String(status.today!.from.surah), verse: String(status.today!.from.verse) } })}
                  accessibilityRole="button"
                >
                  <Text style={[styles.big, { color: colors.gold }]}>{formatPortion(status.today)}</Text>
                  <Text style={[styles.small, { color: colors.textSecondary }]}>{status.today.count} آيات • اضغط للفتح</Text>
                </Pressable>
              ) : (
                <Text style={[styles.big, { color: colors.textSecondary }]}>{status.finished ? "انتهت مدة الخطة" : "يوم راحة / مراجعة"}</Text>
              )}
            </View>
            <View style={[styles.card, paper.surface("soft")]}>
              <Text style={[styles.label, { color: colors.textMuted }]}>التقدّم</Text>
              <Text style={[styles.big, { color: learnt >= status.expectedByToday ? colors.success : colors.gold }]}>
                {learnt} / {status.totalVerses}
              </Text>
              <View style={[styles.track, { backgroundColor: colors.border }]}>
                <View style={{ width: `${(learnt / Math.max(1, status.totalVerses)) * 100}%`, height: 8, backgroundColor: colors.success }} />
              </View>
              <Text style={[styles.small, { color: colors.textSecondary }]}>
                {learnt >= status.expectedByToday
                  ? "أنت على الموعد أو متقدّم، بارك الله فيك"
                  : `متأخر بـ ${status.expectedByToday - learnt} آية عن الخطة`}
              </Text>
              <Text style={[styles.tiny, { color: colors.textMuted }]}>الآية محفوظة عندما يكون مستواها 1 فأكثر.</Text>
            </View>
            <Text style={[styles.section, { color: colors.gold }]}>الأيام القادمة</Text>
            <View style={[styles.card, paper.surface("soft"), { gap: 0 }]}>
              {planPortions(plan).filter((p) => p.day >= localDay()).slice(0, 7).map((p) => (
                <View key={p.day} style={[styles.dayRow, { borderBottomColor: colors.border }]}>
                  <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{WEEKDAYS[new Date(p.day + "T12:00:00Z").getUTCDay()]} {p.day.slice(5)}</Text>
                  <Text style={{ color: colors.textPrimary, fontSize: 14 }}>{p.portion ? formatPortion(p.portion) : "—"}</Text>
                </View>
              ))}
            </View>
            <View style={styles.row}>
              <Pressable onPress={() => router.push("/drill")} style={[styles.btn, { borderColor: colors.gold, flex: 1 }]}>
                <Text style={{ color: colors.gold }}>التسميع</Text>
              </Pressable>
              <Pressable onPress={() => router.push("/map")} style={[styles.btn, { borderColor: colors.gold, flex: 1 }]}>
                <Text style={{ color: colors.gold }}>خريطة الحفظ</Text>
              </Pressable>
              <Pressable onPress={stop} style={[styles.btn, { borderColor: colors.border, flex: 1 }]}>
                <Text style={{ color: colors.textSecondary }}>إلغاء الخطة</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <Text style={[styles.small, { color: colors.textSecondary }]}>اختر ما تريد حفظه والمدة، وتقسّم الخطة الآيات على الأيام بالتساوي.</Text>
            <View style={styles.row}>
              <View style={{ flex: 1 }}><SurahPicker label="من سورة" value={draft.fromSurah} onChange={(n) => setDraft({ ...draft, fromSurah: n, toSurah: Math.max(n, draft.toSurah), fromVerse: undefined })} /></View>
              <View style={{ flex: 1 }}><SurahPicker label="إلى سورة" value={draft.toSurah} onChange={(n) => setDraft({ ...draft, toSurah: n, fromSurah: Math.min(n, draft.fromSurah), toVerse: undefined })} /></View>
            </View>
            <View style={styles.row}>
              {(["fromVerse", "toVerse"] as const).map((k) => {
                const max = SURAHS[(k === "fromVerse" ? draft.fromSurah : draft.toSurah) - 1].versesCount;
                const val = draft[k] ?? (k === "fromVerse" ? 1 : max);
                return (
                  <View key={k} style={[styles.stepper, paper.surface("soft")]}>
                    <Text style={[styles.small, { color: colors.textMuted }]}>{k === "fromVerse" ? "من الآية" : "إلى الآية"}</Text>
                    <View style={styles.stepRow}>
                      <Pressable onPress={() => setVerse(k, -1)} onLongPress={() => setVerse(k, -10)} hitSlop={8} accessibilityLabel="أنقص">
                        <Ionicons name="remove-circle-outline" size={24} color={colors.gold} />
                      </Pressable>
                      <Text style={[styles.pickerValue, { color: colors.textPrimary }]}>{val}</Text>
                      <Pressable onPress={() => setVerse(k, 1)} onLongPress={() => setVerse(k, 10)} hitSlop={8} accessibilityLabel="زد">
                        <Ionicons name="add-circle-outline" size={24} color={colors.gold} />
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
            <Text style={[styles.section, { color: colors.gold }]}>المدة (أسابيع)</Text>
            <View style={styles.chips}>
              {WEEK_CHOICES.map((w) => (
                <Pressable key={w} onPress={() => setDraft({ ...draft, weeks: w })} style={[styles.chip, { borderColor: draft.weeks === w ? colors.gold : colors.border, backgroundColor: draft.weeks === w ? colors.gold + "22" : "transparent" }]}>
                  <Text style={{ color: draft.weeks === w ? colors.gold : colors.textSecondary }}>{w}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={[styles.section, { color: colors.gold }]}>أيام الراحة</Text>
            <View style={styles.chips}>
              {WEEKDAYS.map((d, i) => {
                const on = draft.restDays.includes(i);
                return (
                  <Pressable
                    key={d}
                    onPress={() => setDraft({ ...draft, restDays: on ? draft.restDays.filter((x) => x !== i) : draft.restDays.length < 6 ? [...draft.restDays, i] : draft.restDays })}
                    style={[styles.chip, { borderColor: on ? colors.gold : colors.border, backgroundColor: on ? colors.gold + "22" : "transparent" }]}
                  >
                    <Text style={{ color: on ? colors.gold : colors.textSecondary, fontSize: 13 }}>{d}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={[styles.card, paper.surface("soft")]}>
              <Ionicons name="calendar-outline" size={22} color={colors.gold} />
              <Text style={[styles.big, { color: colors.textPrimary }]}>{draftDays > 0 ? Math.ceil(draftVerses / draftDays) : 0} آيات يوميًا تقريبًا</Text>
              <Text style={[styles.small, { color: colors.textSecondary }]}>{draftVerses} آية على {draftDays} يوم حفظ</Text>
            </View>
            <Pressable onPress={() => setPlan({ ...draft, start: localDay() })} style={[styles.btn, { borderColor: colors.gold, backgroundColor: colors.gold }]} accessibilityRole="button">
              <Text style={{ color: colors.bgDark, fontSize: 16, fontWeight: "700" }}>ابدأ الخطة</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 14, gap: 12, paddingBottom: 60 },
  card: { borderRadius: 10, padding: 14, gap: 6, alignItems: "center" },
  row: { flexDirection: "row", gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 7 },
  label: { fontSize: 13 },
  small: { fontSize: 13, textAlign: "center" },
  tiny: { fontSize: 11 },
  big: { fontSize: 22, fontWeight: "700", textAlign: "center" },
  section: { fontSize: 15, fontWeight: "700", textAlign: "auto" },
  track: { height: 8, borderRadius: 4, alignSelf: "stretch", overflow: "hidden" },
  dayRow: { flexDirection: "row", justifyContent: "space-between", alignSelf: "stretch", paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  btn: { borderWidth: 1, borderRadius: 10, paddingVertical: 12, alignItems: "center" },
  picker: { borderRadius: 10, padding: 10, gap: 2 },
  stepper: { flex: 1, borderRadius: 10, padding: 10, gap: 4, alignItems: "center" },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  pickerValue: { fontSize: 16, fontWeight: "600", textAlign: "auto" },
  backdrop: { flex: 1, backgroundColor: "#0008", justifyContent: "center", padding: 24 },
  sheet: { borderRadius: 12, maxHeight: "80%", overflow: "hidden" },
  option: { padding: 14, borderBottomWidth: StyleSheet.hairlineWidth },
});
