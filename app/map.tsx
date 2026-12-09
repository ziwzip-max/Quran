import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useMastery } from "@/contexts/MasteryContext";
import { useSurface } from "@/utils/useSurface";
import { SURAHS } from "@/constants/quranData";
import { TOTAL_PAGES, juzOf, versesOfPage } from "@/utils/pages";
import { pageLevels } from "@/utils/quranMap";

const surahName = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");
const versesCount = (s: number) => SURAHS[s - 1].versesCount;

/** 57 — The whole Quran as a grid of its 604 pages (or 30 juz), coloured by mastery. */
export default function MapScreen() {
  const { colors } = useSettings();
  const paper = useSurface();
  const { masteryMap } = useMastery();
  const [view, setView] = useState<"pages" | "juz">("pages");
  const [selected, setSelected] = useState<number | null>(null);
  const levels = useMemo(() => pageLevels(masteryMap, versesCount), [masteryMap]);
  const shades = [colors.border + "88", colors.gold + "55", colors.gold + "AA", colors.success];
  const shade = (avg: number, learnt: number) => (learnt === 0 ? shades[0] : shades[Math.max(1, Math.min(3, Math.round(avg)))]);

  const juz = useMemo(() => {
    const out = Array.from({ length: 30 }, () => ({ learnt: 0, total: 0 }));
    for (const s of SURAHS) {
      for (const v of s.verses) {
        const j = juzOf(s.number, v.number) - 1;
        out[j].total++;
        if ((masteryMap[`${s.number}:${v.number}`] ?? 0) >= 1) out[j].learnt++;
      }
    }
    return out;
  }, [masteryMap]);

  const learntPages = levels.filter((l) => l.learnt > 0).length;
  const fullPages = levels.filter((l) => l.learnt === l.total).length;
  const open = (page: number) => {
    const first = versesOfPage(page, versesCount)[0];
    router.push({ pathname: "/surah/[id]", params: { id: String(first.surah), verse: String(first.verse) } });
  };
  const sel = selected ? levels[selected - 1] : null;
  const selFirst = selected ? versesOfPage(selected, versesCount)[0] : null;

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="خريطة الحفظ" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.summary, paper.surface("strong")]}>
          <Text style={[styles.big, { color: colors.gold }]}>{fullPages}</Text>
          <Text style={[styles.small, { color: colors.textSecondary }]}>صفحة محفوظة كاملة من {TOTAL_PAGES}، و{learntPages - fullPages} صفحة جزئيًا</Text>
        </View>
        <View style={styles.tabs}>
          {([["pages", "الصفحات"], ["juz", "الأجزاء"]] as const).map(([k, label]) => (
            <Pressable key={k} onPress={() => setView(k)} accessibilityRole="tab" accessibilityState={{ selected: view === k }} style={[styles.tab, { borderColor: view === k ? colors.gold : colors.border, backgroundColor: view === k ? colors.gold + "22" : "transparent" }]}>
              <Text style={{ color: view === k ? colors.gold : colors.textSecondary }}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {view === "pages" ? (
          <>
            <View style={styles.pageGrid}>
              {levels.map((l, i) => (
                <Pressable
                  key={i}
                  onPress={() => setSelected(i + 1)}
                  accessibilityLabel={`صفحة ${i + 1}`}
                  style={[styles.cell, { backgroundColor: shade(l.avg, l.learnt), borderColor: selected === i + 1 ? colors.textPrimary : "transparent" }]}
                />
              ))}
            </View>
            {sel && selected && selFirst && (
              <Pressable onPress={() => open(selected)} accessibilityRole="button" style={[styles.selRow, paper.surface("strong")]}>
                <Text style={[styles.mid, { color: colors.textPrimary }]}>صفحة {selected} • {surahName(selFirst.surah)} • الجزء {juzOf(selFirst.surah, selFirst.verse)}</Text>
                <Text style={[styles.small, { color: colors.textSecondary }]}>{sel.learnt} / {sel.total} آية محفوظة • اضغط للفتح</Text>
              </Pressable>
            )}
          </>
        ) : (
          <View style={styles.juzGrid}>
            {juz.map((j, i) => {
              const pct = j.total ? j.learnt / j.total : 0;
              return (
                <View key={i} style={[styles.juzCell, paper.surface("strong")]}>
                  <Text style={[styles.small, { color: colors.textSecondary }]}>الجزء {i + 1}</Text>
                  <Text style={[styles.mid, { color: pct >= 1 ? colors.success : colors.gold }]}>{Math.round(pct * 100)}%</Text>
                  <View style={[styles.track, { backgroundColor: colors.border }]}>
                    <View style={{ width: `${pct * 100}%`, height: "100%", backgroundColor: pct >= 1 ? colors.success : colors.gold }} />
                  </View>
                </View>
              );
            })}
          </View>
        )}
        <View style={styles.legend}>
          {["غير محفوظة", "مستوى 1", "مستوى 2", "متقنة"].map((l, i) => (
            <View key={l} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: shades[i] }]} />
              <Text style={[styles.small, { color: colors.textMuted }]}>{l}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 12, gap: 12, paddingBottom: 60 },
  summary: { borderRadius: 14, padding: 14, alignItems: "center", gap: 2 },
  big: { fontSize: 30, fontWeight: "700" },
  mid: { fontSize: 15, fontWeight: "700", textAlign: "auto" },
  small: { fontSize: 12, textAlign: "auto" },
  tabs: { flexDirection: "row", gap: 8 },
  tab: { flex: 1, borderWidth: 1, borderRadius: 10, minHeight: 40, alignItems: "center", justifyContent: "center" },
  pageGrid: { flexDirection: "row", flexWrap: "wrap", gap: 2 },
  cell: { width: 14, height: 14, borderRadius: 2, borderWidth: 1 },
  selRow: { borderRadius: 12, padding: 12, gap: 2 },
  juzGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  juzCell: { flexBasis: "30%", flexGrow: 1, borderRadius: 10, padding: 10, gap: 4 },
  track: { height: 5, borderRadius: 3, overflow: "hidden" },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "center" },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  legendDot: { width: 12, height: 12, borderRadius: 2 },
});
