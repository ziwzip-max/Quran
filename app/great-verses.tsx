import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useBookmarks } from "@/contexts/BookmarksContext";
import { useAudio } from "@/contexts/AudioContext";
import { useSurface } from "@/utils/useSurface";
import { useStored } from "@/utils/useStored";
import { shareText } from "@/utils/share";
import { SURAHS } from "@/constants/quranData";
import { PassagesList } from "@/components/PassagesList";
import { SELECTED_PASSAGES } from "@/constants/selectedPassages";
import { GREAT_CATEGORIES, GREAT_READ_KEY, GREAT_VERSES, greatKey, type GreatCategory, type GreatVerse } from "@/constants/greatVerses";

const surahName = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");
const refOf = (g: GreatVerse) => `${surahName(g.surah)} ${g.from === g.to ? g.from : `${g.from}–${g.to}`}`;
const MAX_SHOWN = 3;
const PASSAGES = "مختارات";
const TABS: { key: GreatCategory | typeof PASSAGES; label: string }[] = [
  ...GREAT_CATEGORIES.map((c) => ({ key: c.key, label: c.label })),
  { key: PASSAGES, label: `مختارات ${SELECTED_PASSAGES.length}` },
];

function ActionButton({ icon, label, onPress, active }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; active?: boolean }) {
  const { colors } = useSettings();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={[styles.iconBtn, { borderColor: active ? colors.gold : colors.border, backgroundColor: active ? colors.gold + "1A" : "transparent" }]}
    >
      <Ionicons name={icon} size={19} color={colors.gold} />
    </Pressable>
  );
}

export default function GreatVersesScreen() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const { playRange } = useAudio();
  const params = useLocalSearchParams<{ cat?: string; open?: string }>();
  const [cat, setCat] = useState<GreatCategory | typeof PASSAGES>(() => {
    if (params.cat === PASSAGES) return PASSAGES;
    const fromOpen = GREAT_VERSES.find((g) => greatKey(g) === params.open)?.category;
    if (fromOpen) return fromOpen;
    return GREAT_CATEGORIES.some((c) => c.key === params.cat) ? (params.cat as GreatCategory) : "عظيمة";
  });
  const list = GREAT_VERSES.filter((g) => g.category === cat);
  const [openKey, setOpenKey] = useState<string | null>(() => params.open ?? greatKey(list[0]));
  const [read, setRead] = useStored<string[]>(GREAT_READ_KEY, []);
  const readSet = new Set(read);

  const pickCat = (c: GreatCategory | typeof PASSAGES) => {
    setCat(c);
    const first = GREAT_VERSES.find((g) => g.category === c);
    setOpenKey(first ? greatKey(first) : null);
  };
  const open = (g: GreatVerse) =>
    router.push({ pathname: "/surah/[id]", params: { id: String(g.surah), verse: String(g.from) } });
  const toggleRead = (key: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setRead((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader
        title="آيات مختارة"
        titleFont="IBMPlexSansArabic_400Regular"
        titleSize={18}
        right={<Text style={[styles.count, { color: colors.textMuted }]}>{readSet.size} / {GREAT_VERSES.length} تمّ تدبّرها</Text>}
      />
      <View style={[styles.segment, { backgroundColor: colors.border + "66" }]} accessibilityRole="tablist">
        {TABS.map((c) => {
          const on = cat === c.key;
          return (
            <Pressable
              key={c.key}
              onPress={() => pickCat(c.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[styles.segBtn, on && [paper.surface("strong"), { borderWidth: 0 }]]}
            >
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: on ? colors.gold : colors.textSecondary, fontSize: 12, fontWeight: on ? "700" : "400" }}>{c.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {cat === PASSAGES ? <PassagesList /> : (
      <ScrollView contentContainerStyle={styles.content}>
        {list.map((g) => {
          const key = greatKey(g);
          const isOpen = openKey === key;
          const done = readSet.has(key);
          if (!isOpen) {
            return (
              <Pressable
                key={key}
                onPress={() => setOpenKey(key)}
                accessibilityRole="button"
                accessibilityLabel={`${g.title}، ${refOf(g)}`}
                style={[styles.row, paper.surface("soft")]}
              >
                <View style={styles.head}>
                  <View style={styles.titleRow}>
                    {done && <Ionicons name="checkmark-circle" size={16} color={colors.success} />}
                    <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>{g.title}</Text>
                  </View>
                  <Text style={[styles.ref, { color: colors.gold }]}>{refOf(g)}</Text>
                </View>
                <Text numberOfLines={1} style={[styles.rowMsg, { color: colors.textSecondary }]}>{g.message}</Text>
              </Pressable>
            );
          }
          const verses = SURAHS[g.surah - 1].verses.slice(g.from - 1, g.to);
          const marked = isBookmarked(g.surah, g.from);
          return (
            <View key={key} style={[styles.card, paper.surface("strong")]}>
              <View style={styles.head}>
                <Text style={[styles.title, { color: colors.textPrimary }]}>{g.title}</Text>
                <View style={[styles.pill, { backgroundColor: colors.gold + "18" }]}>
                  <Text style={[styles.ref, { color: colors.gold }]}>{refOf(g)}</Text>
                </View>
              </View>
              <Pressable onPress={() => open(g)} accessibilityRole="button" accessibilityLabel={`افتح ${refOf(g)}`}>
                <Text style={[styles.arabic, { color: colors.textPrimary, fontFamily: arabicFontFamily }]}>
                  {verses.slice(0, MAX_SHOWN).map((v) => `${v.text.trim()} ﴿${v.number}﴾`).join(" ")}
                  {verses.length > MAX_SHOWN ? " …" : ""}
                </Text>
              </Pressable>
              <View style={[styles.box, { backgroundColor: colors.gold + "12" }]}>
                <Text style={[styles.label, { color: colors.gold }]}>الرسالة</Text>
                <Text style={[styles.body, { color: colors.textPrimary }]}>{g.message}</Text>
              </View>
              {g.context ? (
                <View style={styles.contextRow}>
                  <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} style={{ marginTop: 3 }} />
                  <Text style={[styles.context, { color: colors.textSecondary }]}>{g.context}</Text>
                </View>
              ) : null}
              <View style={styles.actions}>
                <Pressable onPress={() => open(g)} accessibilityRole="button" style={[styles.primary, { backgroundColor: colors.gold }]}>
                  <Text style={[styles.primaryText, { color: colors.bgDark }]}>افتح في السورة</Text>
                </Pressable>
                <ActionButton icon={marked ? "bookmark" : "bookmark-outline"} label="تثبيت" active={marked} onPress={() => toggleBookmark(g.surah, g.from)} />
                <ActionButton icon="play-outline" label="استماع" onPress={() => { playRange(g.surah, g.from, g.to, 1, 0).catch(() => {}); }} />
                <ActionButton
                  icon="add-circle-outline"
                  label="أضف إلى خطة الحفظ"
                  onPress={() => router.push({ pathname: "/plan", params: { surah: String(g.surah), from: String(g.from), to: String(g.to) } })}
                />
                <ActionButton
                  icon="share-outline"
                  label="مشاركة"
                  onPress={() => {
                    const text = verses.map((v) => `${v.text.trim()} ﴿${v.number}﴾`).join(" ");
                    shareText(`${g.title}\n\n${text}\n[${refOf(g)}]\n\n${g.message}`).catch(() => {});
                  }}
                />
                <ActionButton icon={done ? "checkmark-done" : "checkmark"} label={done ? "تمّ تدبّرها" : "تدبّرتها"} active={done} onPress={() => toggleRead(key)} />
              </View>
            </View>
          );
        })}
        <Text style={[styles.hint, { color: colors.textMuted }]}>اضغط على آية لعرض رسالتها، وعلى نصّها لفتحها في سورتها.</Text>
      </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  count: { fontSize: 12 },
  segment: { flexDirection: "row", marginHorizontal: 12, marginTop: 10, marginBottom: 2, borderRadius: 12, padding: 4, gap: 4 },
  segBtn: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 9, minHeight: 38, paddingHorizontal: 4 },
  content: { padding: 12, gap: 10, paddingBottom: 60 },
  hint: { fontSize: 12, textAlign: "center", marginTop: 6 },
  row: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, gap: 3 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  rowTitle: { fontSize: 14, fontWeight: "700", textAlign: "auto" },
  rowMsg: { fontSize: 13, textAlign: "auto" },
  card: { borderRadius: 16, padding: 14, gap: 10 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  title: { fontSize: 16, fontWeight: "700", flexShrink: 1, textAlign: "auto" },
  pill: { borderRadius: 10, paddingHorizontal: 9, paddingVertical: 3 },
  ref: { fontSize: 12 },
  arabic: { fontSize: 22, lineHeight: 44, textAlign: "auto", writingDirection: "rtl" },
  box: { borderRadius: 10, padding: 10, gap: 4 },
  label: { fontSize: 12, fontWeight: "700", textAlign: "auto" },
  body: { fontSize: 15, lineHeight: 25, textAlign: "auto" },
  contextRow: { flexDirection: "row", gap: 6, alignItems: "flex-start" },
  context: { fontSize: 13, lineHeight: 21, flex: 1, textAlign: "auto" },
  actions: { flexDirection: "row", gap: 6, alignItems: "stretch" },
  primary: { flex: 1, borderRadius: 10, alignItems: "center", justifyContent: "center", minHeight: 44 },
  primaryText: { fontSize: 13, fontWeight: "700" },
  iconBtn: { width: 40, minHeight: 44, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
