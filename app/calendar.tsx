import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { useStored } from "@/utils/useStored";
import { usePrayerSettings } from "@/utils/prayerSettings";
import { hijriDate } from "@/utils/hijri";
import { RAMADAN_KEY, hijriMonth, localDay, ramadanTotals, type RamadanDay, type RamadanLog } from "@/utils/worship";

const WEEKDAYS = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
const GREG_MONTHS = ["جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان", "جويلية", "أوت", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const DAY = 24 * 3600 * 1000;

function RamadanTracker({ year, todayDay }: { year: number; todayDay: number | null }) {
  const { colors } = useSettings();
  const paper = useSurface();
  const [log, setLog] = useStored<RamadanLog>(RAMADAN_KEY, {});
  const y = log[String(year)] ?? {};
  const totals = ramadanTotals(log, year);

  const patch = (day: number, p: Partial<RamadanDay>) => {
    setLog((prev) => {
      const yy = { ...(prev[String(year)] ?? {}) };
      yy[String(day)] = { ...(yy[String(day)] ?? {}), ...p };
      return { ...prev, [String(year)]: yy };
    });
  };

  return (
    <View style={[styles.card, paper.surface("soft")]}>
      <Text style={[styles.section, { color: colors.gold }]}>متابعة رمضان {year}</Text>
      <Text style={[styles.small, { color: colors.textSecondary }]}>
        الصيام {totals.fasted}/30 • القراءة {Math.round(totals.juz * 10) / 10}/30 جزءاً • التراويح {totals.taraweeh}
      </Text>
      <View style={[styles.track, { backgroundColor: colors.border }]}>
        <View style={{ width: `${Math.min(100, (totals.juz / 30) * 100)}%`, height: 8, backgroundColor: colors.gold }} />
      </View>
      {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => {
        const e = y[String(d)] ?? {};
        const isToday = d === todayDay;
        return (
          <View key={d} style={[styles.ramRow, isToday && { backgroundColor: colors.gold + "18" }]}>
            <Text style={[styles.ramDay, { color: isToday ? colors.gold : colors.textPrimary }]}>{d}</Text>
            <Pressable onPress={() => patch(d, { fasted: !e.fasted })} style={styles.ramBtn} accessibilityRole="checkbox" accessibilityState={{ checked: !!e.fasted }} accessibilityLabel={`صيام اليوم ${d}`}>
              <Ionicons name={e.fasted ? "checkbox" : "square-outline"} size={20} color={e.fasted ? colors.success : colors.textMuted} />
              <Text style={[styles.small, { color: colors.textSecondary }]}>صيام</Text>
            </Pressable>
            <Pressable onPress={() => patch(d, { taraweeh: !e.taraweeh })} style={styles.ramBtn} accessibilityRole="checkbox" accessibilityState={{ checked: !!e.taraweeh }} accessibilityLabel={`تراويح اليوم ${d}`}>
              <Ionicons name={e.taraweeh ? "checkbox" : "square-outline"} size={20} color={e.taraweeh ? colors.success : colors.textMuted} />
              <Text style={[styles.small, { color: colors.textSecondary }]}>تراويح</Text>
            </Pressable>
            <View style={styles.ramBtn}>
              <Pressable onPress={() => patch(d, { juz: Math.max(0, (e.juz ?? 0) - 0.5) })} hitSlop={8} accessibilityLabel="أنقص نصف جزء">
                <Ionicons name="remove-circle-outline" size={20} color={colors.textMuted} />
              </Pressable>
              <Text style={[styles.small, { color: colors.textPrimary, minWidth: 34, textAlign: "center" }]}>{e.juz ?? 0} ج</Text>
              <Pressable onPress={() => patch(d, { juz: (e.juz ?? 0) + 0.5 })} hitSlop={8} accessibilityLabel="أضف نصف جزء">
                <Ionicons name="add-circle-outline" size={20} color={colors.gold} />
              </Pressable>
            </View>
          </View>
        );
      })}
    </View>
  );
}

export default function CalendarScreen() {
  const { colors } = useSettings();
  const paper = useSurface();
  const { settings } = usePrayerSettings();
  const offset = settings.hijriOffset;
  const [shift, setShift] = useState(0); // months from the current one
  const today = localDay();

  const month = useMemo(() => {
    // Step ~29.5 days per month from today, then take that month.
    const at = new Date(Date.now() + Math.round(shift * 29.53) * DAY);
    return hijriMonth(at, offset);
  }, [shift, offset]);

  const first = month.days[0];
  const blanks = first ? first.weekday : 0;
  const todayHijri = hijriDate(new Date(), offset);
  const isRamadan = first?.hijri.month === 9;
  const occasions = month.days.filter((d) => d.occasion);
  const greg = (day: string) => {
    const [, m, d] = day.split("-").map(Number);
    return { d, m };
  };
  const gFirst = first ? greg(first.day) : null;
  const gLast = month.days.length ? greg(month.days[month.days.length - 1].day) : null;

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="التقويم الهجري" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.nav}>
          <Pressable onPress={() => setShift(shift - 1)} hitSlop={10} accessibilityLabel="الشهر السابق">
            <Ionicons name="chevron-forward" size={24} color={colors.gold} />
          </Pressable>
          <View style={{ alignItems: "center" }}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>{month.title}</Text>
            {gFirst && gLast && (
              <Text style={[styles.small, { color: colors.textMuted }]}>
                {GREG_MONTHS[gFirst.m - 1]}{gFirst.m !== gLast.m ? ` – ${GREG_MONTHS[gLast.m - 1]}` : ""}
              </Text>
            )}
          </View>
          <Pressable onPress={() => setShift(shift + 1)} hitSlop={10} accessibilityLabel="الشهر التالي">
            <Ionicons name="chevron-back" size={24} color={colors.gold} />
          </Pressable>
        </View>
        {shift !== 0 && (
          <Pressable onPress={() => setShift(0)} style={{ alignSelf: "center" }}>
            <Text style={{ color: colors.gold }}>العودة إلى الشهر الحالي</Text>
          </Pressable>
        )}

        <View style={[styles.card, paper.surface("soft")]}>
          <View style={styles.grid}>
            {WEEKDAYS.map((w) => (
              <Text key={w} style={[styles.cell, styles.head, { color: colors.textMuted }]}>{w}</Text>
            ))}
            {Array.from({ length: blanks }, (_, i) => <View key={`b${i}`} style={styles.cell} />)}
            {month.days.map((d) => {
              const isToday = d.day === today;
              return (
                <View
                  key={d.day}
                  accessibilityLabel={`${d.hijri.day} ${month.title}${d.occasion ? "، " + d.occasion : ""}${d.fast ? "، " + d.fast : ""}`}
                  style={[
                    styles.cell,
                    styles.dayCell,
                    isToday && { borderColor: colors.gold, borderWidth: 2 },
                    d.occasion ? { backgroundColor: colors.gold + "30" } : d.fast ? { backgroundColor: colors.success + "1E" } : null,
                  ]}
                >
                  <Text style={[styles.hDay, { color: colors.textPrimary }]}>{d.hijri.day}</Text>
                  <Text style={[styles.gDay, { color: colors.textMuted }]}>{greg(d.day).d}</Text>
                </View>
              );
            })}
          </View>
          <View style={styles.legend}>
            <View style={[styles.dot, { backgroundColor: colors.gold + "60" }]} />
            <Text style={[styles.small, { color: colors.textSecondary }]}>مناسبة</Text>
            <View style={[styles.dot, { backgroundColor: colors.success + "50" }]} />
            <Text style={[styles.small, { color: colors.textSecondary }]}>صيام مستحب</Text>
          </View>
        </View>

        {occasions.length > 0 && (
          <View style={[styles.card, paper.surface("soft")]}>
            <Text style={[styles.section, { color: colors.gold }]}>المناسبات</Text>
            {occasions.map((d) => (
              <Text key={d.day} style={[styles.line, { color: colors.textPrimary }]}>
                {d.hijri.day} {month.title.split(" ")[0]} ({greg(d.day).d} {GREG_MONTHS[greg(d.day).m - 1]}) — {d.occasion}
              </Text>
            ))}
          </View>
        )}

        <View style={[styles.card, paper.surface("soft")]}>
          <Text style={[styles.section, { color: colors.gold }]}>أيام الصيام المستحب هذا الشهر</Text>
          <Text style={[styles.line, { color: colors.textSecondary }]}>
            {isRamadan
              ? "شهر رمضان: صيام فريضة."
              : Array.from(new Set(month.days.filter((d) => d.fast).map((d) => d.fast))).join(" • ") || "—"}
          </Text>
          <Text style={[styles.small, { color: colors.textMuted }]}>
            التواريخ حسب تقويم أم القرى مع تعديل الهجري في إعدادات الصلاة ({offset > 0 ? "+" : ""}{offset}). قد تختلف برؤية الهلال.
          </Text>
        </View>

        {isRamadan && <RamadanTracker year={first.hijri.year} todayDay={todayHijri.month === 9 ? todayHijri.day : null} />}
        {!isRamadan && (
          <Pressable onPress={() => setShift(((9 - todayHijri.month + 12) % 12) || 0)} style={[styles.card, paper.surface("soft")]}>
            <Text style={{ color: colors.gold, fontSize: 15, textAlign: "auto" }}>متابعة رمضان (الصيام والقراءة والتراويح) ←</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 12, gap: 12, paddingBottom: 60 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8 },
  title: { fontSize: 20, fontWeight: "700" },
  card: { borderRadius: 10, padding: 12, gap: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: "center", justifyContent: "center" },
  head: { aspectRatio: undefined, paddingVertical: 4, fontSize: 11, textAlign: "center" },
  dayCell: { borderRadius: 8, borderWidth: 0 },
  hDay: { fontSize: 16, fontWeight: "700" },
  gDay: { fontSize: 10 },
  legend: { flexDirection: "row", alignItems: "center", gap: 6, justifyContent: "center" },
  dot: { width: 12, height: 12, borderRadius: 3 },
  section: { fontSize: 15, fontWeight: "700", textAlign: "auto" },
  line: { fontSize: 14, textAlign: "auto", lineHeight: 22 },
  small: { fontSize: 12, textAlign: "auto" },
  track: { height: 8, borderRadius: 4, overflow: "hidden" },
  ramRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 4, borderRadius: 6, paddingHorizontal: 4 },
  ramDay: { width: 26, fontSize: 15, fontWeight: "700", textAlign: "center" },
  ramBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
});
