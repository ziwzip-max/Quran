import React, { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { SURAHS } from "@/constants/quranData";
import { TAFSIR_SOURCES, TAFSIR_SOURCE_KEY, fetchTafsir } from "@/utils/tafsirSources";
import { similarVerses } from "@/utils/mutashabihat";
import { useStored } from "@/utils/useStored";
import { fetchWordByWord, type WbwWord } from "@/utils/wordByWord";
import { wordOccurrences } from "@/utils/arabicSearch";
import { router } from "expo-router";
import { HIGHLIGHTS, useAnnotations, verseKey, type HighlightColor } from "@/utils/annotations";

function WordByWord({ surahNum, verseNum, colors, arabicFont }: {
  surahNum: number; verseNum: number;
  colors: ReturnType<typeof useSettings>["colors"];
  arabicFont: string | undefined;
}) {
  const [words, setWords] = useState<WbwWord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    setWords(null);
    setPicked(null);
    setFailed(false);
    fetchWordByWord(surahNum, verseNum).then((w) => alive && setWords(w)).catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [surahNum, verseNum]);
  if (failed) return <Text style={{ color: colors.textMuted, textAlign: "center", fontSize: 13 }}>تعذّر تحميل معاني الكلمات (يحتاج اتصالاً بالإنترنت أول مرة).</Text>;
  if (!words) return <ActivityIndicator color={colors.gold} />;
  const occ = picked === null ? null : wordOccurrences(words[picked]?.arabic ?? "");
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, direction: "rtl" }}>
        {words.map((w, i) => (
          <Pressable key={i} onPress={() => setPicked(picked === i ? null : i)} accessibilityRole="button" accessibilityLabel={`مواضع كلمة ${w.arabic}`}
            style={{ borderWidth: 1, borderColor: picked === i ? colors.gold : colors.border, backgroundColor: picked === i ? colors.gold + "18" : "transparent", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, alignItems: "center", minWidth: 64 }}>
            <Text style={{ fontSize: 20, lineHeight: 34, color: colors.textPrimary, fontFamily: arabicFont }}>{w.arabic}</Text>
            <Text style={{ fontSize: 11, color: colors.textMuted }}>{w.translit}</Text>
            <Text style={{ fontSize: 12, color: colors.gold, textAlign: "center", maxWidth: 120 }}>{w.meaning}</Text>
          </Pressable>
        ))}
      </View>
      {occ && (
        <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10, gap: 6 }}>
          <Text style={{ color: colors.textPrimary, fontSize: 14, textAlign: "auto" }}>
            {occ.count > 0
              ? `وردت «${words[picked!].arabic}» بهذا اللفظ ${occ.count} مرة في ${occ.hits.length} آية`
              : "لم يُعثر على هذا اللفظ بعينه في موضع آخر"}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {occ.hits.filter((h) => !(h.surahNumber === surahNum && h.verseNumber === verseNum)).slice(0, 8).map((h) => (
              <Pressable key={`${h.surahNumber}:${h.verseNumber}`} onPress={() => router.push({ pathname: "/surah/[id]", params: { id: String(h.surahNumber), verse: String(h.verseNumber) } })}
                accessibilityRole="button" style={{ borderRadius: 999, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 10, paddingVertical: 4 }}>
                <Text style={{ color: colors.gold, fontSize: 12 }}>{`${SURAHS[h.surahNumber - 1].nameArabic} ${h.verseNumber}`}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

function TafsirContent({ surahNum, verseNum, colors, arabicFont }: {
  surahNum: number; verseNum: number;
  colors: ReturnType<typeof useSettings>["colors"];
  arabicFont: string | undefined;
}) {
  const [tafsir, setTafsir] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const verseText = SURAHS.find(s => s.number === surahNum)?.verses.find(v => v.number === verseNum)?.text ?? "";
  const { map, update } = useAnnotations();
  const ann = map[verseKey(surahNum, verseNum)];
  const [draft, setDraft] = useState(ann?.note ?? "");
  useEffect(() => { setDraft(map[verseKey(surahNum, verseNum)]?.note ?? ""); }, [surahNum, verseNum]); // eslint-disable-line react-hooks/exhaustive-deps

  const [sourceId, setSourceId] = useStored<string>(TAFSIR_SOURCE_KEY, "muyassar");
  const source = TAFSIR_SOURCES.find((t) => t.id === sourceId) ?? TAFSIR_SOURCES[0];
  const [showAll, setShowAll] = useState(false);
  const [wbw, setWbw] = useState(false);
  const similar = React.useMemo(() => similarVerses(surahNum, verseNum, 4), [surahNum, verseNum]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(false);
    setTafsir(null);
    setShowAll(false);
    // Saved on the device after the first download, so it also opens offline.
    fetchTafsir(source, surahNum, verseNum)
      .then(t => { if (alive) { setTafsir(t); setLoading(false); } })
      .catch(() => { if (alive) { setError(true); setLoading(false); } });
    return () => { alive = false; };
  }, [surahNum, verseNum, source]);

  const LONG = 2500;
  const shownText = tafsir && !showAll && tafsir.length > LONG ? tafsir.slice(0, LONG) + " …" : tafsir;

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }} showsVerticalScrollIndicator={false}>
      <Text style={{ fontSize: 22, textAlign: "auto", lineHeight: 40, color: colors.textPrimary, fontFamily: arabicFont }}>
        {verseText}
      </Text>
      <Pressable onPress={() => setWbw((x) => !x)} accessibilityRole="button" accessibilityState={{ expanded: wbw }} style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
        <Ionicons name={wbw ? "chevron-up" : "language-outline"} size={16} color={colors.gold} />
        <Text style={{ color: colors.gold, fontSize: 13 }}>معاني الكلمات (كلمة بكلمة، بالإنجليزية)</Text>
      </Pressable>
      {wbw && <WordByWord surahNum={surahNum} verseNum={verseNum} colors={colors} arabicFont={arabicFont} />}
      <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
        <Text style={{ color: colors.textMuted, fontSize: 13 }}>تظليل</Text>
        {(Object.keys(HIGHLIGHTS) as HighlightColor[]).map((c) => (
          <Pressable
            key={c}
            onPress={() => update(surahNum, verseNum, { color: ann?.color === c ? null : c })}
            accessibilityRole="button"
            accessibilityLabel={`تظليل ${HIGHLIGHTS[c].label}`}
            style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: HIGHLIGHTS[c].bg, borderWidth: ann?.color === c ? 2 : 1, borderColor: ann?.color === c ? colors.gold : colors.border }}
          />
        ))}
      </View>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        onBlur={() => update(surahNum, verseNum, { note: draft })}
        placeholder="ملاحظتي على هذه الآية..."
        placeholderTextColor={colors.textMuted}
        multiline
        style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 10, minHeight: 56, color: colors.textPrimary, textAlign: "auto", fontSize: 15 }}
      />
      <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {TAFSIR_SOURCES.map((t) => (
          <Pressable
            key={t.id}
            onPress={() => setSourceId(t.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: t.id === source.id }}
            style={{ borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, borderColor: t.id === source.id ? colors.gold : colors.border, backgroundColor: t.id === source.id ? colors.gold + "22" : "transparent" }}
          >
            <Text style={{ color: t.id === source.id ? colors.gold : colors.textSecondary, fontSize: 13 }}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {loading
        ? <ActivityIndicator color={colors.gold} style={{ marginVertical: 20 }} />
        : error
          ? <Text style={{ textAlign: "center", color: colors.textMuted, fontFamily: "IBMPlexSansArabic_400Regular", fontSize: 14 }}>تعذّر تحميل التفسير. يحتاج أول عرض إلى اتصال بالإنترنت، ثم يعمل دون اتصال.</Text>
          : !tafsir
            ? <Text style={{ textAlign: "center", color: colors.textMuted, fontSize: 14 }}>{source.id === "asbab" ? "لا يوجد سبب نزول مروي لهذه الآية." : "لا يوجد نص لهذه الآية في هذا التفسير."}</Text>
            : <>
                <Text
                  selectable
                  style={{ fontSize: source.rtl ? 16 : 15, textAlign: source.rtl ? "auto" : "left", writingDirection: source.rtl ? "rtl" : "ltr", lineHeight: 28, color: colors.textSecondary, fontFamily: source.rtl ? arabicFont : undefined }}
                >
                  {shownText}
                </Text>
                {tafsir.length > LONG && !showAll && (
                  <Pressable onPress={() => setShowAll(true)} accessibilityRole="button">
                    <Text style={{ color: colors.gold, textAlign: "center" }}>عرض النص كاملاً ({Math.round(tafsir.length / 1000)} ألف حرف)</Text>
                  </Pressable>
                )}
              </>
      }
      <Text style={{ fontSize: 11, textAlign: "center", color: colors.textMuted, fontFamily: "IBMPlexSansArabic_400Regular" }}>
        {source.credit}
      </Text>
      {similar.length > 0 && (
        <View style={{ gap: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: 12 }}>
          <Text style={{ color: colors.gold, fontSize: 14, fontWeight: "700", textAlign: "auto" }}>آيات متشابهة (انتبه للفروق بالأحمر)</Text>
          {similar.map((v) => (
            <Pressable
              key={`${v.surah}:${v.verse}`}
              onPress={() => router.push({ pathname: "/surah/[id]", params: { id: String(v.surah), verse: String(v.verse) } })}
              accessibilityRole="button"
              style={{ gap: 2 }}
            >
              <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: "auto" }}>
                {SURAHS[v.surah - 1].nameArabic.replace(/^سُورَةُ\s*/u, "")} {v.verse}
              </Text>
              <Text style={{ fontSize: 18, lineHeight: 34, textAlign: "auto", fontFamily: arabicFont }}>
                {v.words.map((w, k) => (
                  <Text key={k} style={{ color: w.differs ? colors.error : colors.textPrimary }}>{w.text + " "}</Text>
                ))}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

/** Bottom sheet with the verse, its tafsir (several books), asbab al-nuzul and similar verses. `verse` null = closed. */
export function TafsirSheet({ verse, onClose }: { verse: { surahNum: number; verseNum: number } | null; onClose: () => void }) {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={verse !== null} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          onPress={() => {}}
          style={[styles.sheet, { ...paper.surface("strong"), borderBottomWidth: 0, paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 10 }]}
        >
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="إغلاق">
              <Ionicons name="close" size={22} color={colors.textMuted} />
            </Pressable>
            <Text style={[styles.title, { color: colors.textPrimary }]}>التفسير والتدبّر</Text>
            <View style={{ width: 22 }} />
          </View>
          {verse !== null && (
            <TafsirContent surahNum={verse.surahNum} verseNum={verse.verseNum} colors={colors} arabicFont={arabicFontFamily} />
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 12, borderTopRightRadius: 12, borderTopWidth: 1, maxHeight: "75%" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  title: { fontFamily: "IBMPlexSansArabic_700Bold", fontSize: 17, textAlign: "center" },
});
