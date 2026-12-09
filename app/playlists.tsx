import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useAudio } from "@/contexts/AudioContext";
import { useSurface } from "@/utils/useSurface";
import { useStored } from "@/utils/useStored";
import { SURAHS } from "@/constants/quranData";
import { RECITERS_LIST } from "@/constants/themes";

const PLAYLIST_KEY = "al_hifz_playlist";
const surahName = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");

interface Playlist {
  surahs: number[];
  /** Last verse heard per surah, to resume. */
  resume: Record<string, number>;
}
const DEFAULT_PLAYLIST: Playlist = { surahs: [18, 36, 67, 56, 55, 32], resume: {} };

/** Compare reciters: the same verse, one reciter after the other. */
function CompareReciters() {
  const { colors, reciterId, setReciterId } = useSettings();
  const paper = useSurface();
  const { play } = useAudio();
  const [a, setA] = useState(reciterId);
  const [b, setB] = useState(RECITERS_LIST.find((r) => r.id !== reciterId)?.id ?? reciterId);
  const [verse, setVerse] = useState<[number, number]>([1, 2]);
  const playWith = (id: string) => {
    // The player reads the reciter from settings; switch it, then play once it has applied.
    setReciterId(id);
    setTimeout(() => play(verse[0], verse[1]).catch(() => {}), 150);
  };
  // Reciters with whole-surah files only cannot play a single verse.
  const verseReciters = RECITERS_LIST.filter((r) => r.folder);

  const row = (value: string, onChange: (v: string) => void) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
      {verseReciters.map((r) => (
        <Pressable key={r.id} onPress={() => onChange(r.id)} style={[styles.chip, { borderColor: value === r.id ? colors.gold : colors.border, backgroundColor: value === r.id ? colors.gold + "22" : "transparent" }]}>
          <Text style={{ color: value === r.id ? colors.gold : colors.textSecondary, fontSize: 13 }}>{r.labelAr}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );

  return (
    <View style={[styles.card, paper.surface("soft")]}>
      <Text style={[styles.section, { color: colors.gold }]}>مقارنة القرّاء</Text>
      <View style={styles.verseRow}>
        <Pressable onPress={() => setVerse(([s, v]) => (v > 1 ? [s, v - 1] : s > 1 ? [s - 1, SURAHS[s - 2].versesCount] : [s, v]))} hitSlop={8} accessibilityLabel="الآية السابقة">
          <Ionicons name="chevron-forward" size={22} color={colors.gold} />
        </Pressable>
        <Text style={{ color: colors.textPrimary, fontSize: 15 }}>{surahName(verse[0])} {verse[1]}</Text>
        <Pressable onPress={() => setVerse(([s, v]) => (v < SURAHS[s - 1].versesCount ? [s, v + 1] : s < 114 ? [s + 1, 1] : [s, v]))} hitSlop={8} accessibilityLabel="الآية التالية">
          <Ionicons name="chevron-back" size={22} color={colors.gold} />
        </Pressable>
      </View>
      <Text style={[styles.small, { color: colors.textMuted }]} numberOfLines={2}>{SURAHS[verse[0] - 1].verses[verse[1] - 1].text}</Text>
      <Text style={[styles.small, { color: colors.textSecondary }]}>القارئ أ</Text>
      {row(a, setA)}
      <Text style={[styles.small, { color: colors.textSecondary }]}>القارئ ب</Text>
      {row(b, setB)}
      <View style={styles.btnRow}>
        {([["أ", a], ["ب", b]] as const).map(([label, id]) => (
          <Pressable key={label} onPress={() => playWith(id)} style={[styles.btn, { borderColor: colors.gold }]} accessibilityRole="button">
            <Ionicons name="play" size={16} color={colors.gold} />
            <Text style={{ color: colors.gold }}>استمع {label}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={[styles.tiny, { color: colors.textMuted }]}>يصبح آخر قارئ استمعت إليه هو القارئ المختار في التطبيق.</Text>
    </View>
  );
}

export default function PlaylistsScreen() {
  const { colors, continuousPlay, setContinuousPlay } = useSettings();
  const paper = useSurface();
  const { play, stop, currentSurahNum, currentVerseNum, currentKey, isPlaying } = useAudio();
  const [list, setList] = useStored<Playlist>(PLAYLIST_KEY, DEFAULT_PLAYLIST);
  const [active, setActive] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const lastHeard = useRef<{ surah: number; verse: number } | null>(null);

  // Save the position while a playlist surah plays.
  useEffect(() => {
    if (active === null || currentSurahNum !== active || !currentVerseNum) return;
    lastHeard.current = { surah: currentSurahNum, verse: currentVerseNum };
    setList((l) => ({ ...l, resume: { ...l.resume, [String(currentSurahNum)]: currentVerseNum } }));
  }, [active, currentSurahNum, currentVerseNum, setList]);

  // When a surah ends, go on with the next one in the list.
  useEffect(() => {
    if (active === null || currentKey !== null || isPlaying) return;
    const last = lastHeard.current;
    if (!last || last.surah !== active || last.verse < SURAHS[active - 1].versesCount) return;
    setList((l) => ({ ...l, resume: { ...l.resume, [String(active)]: 1 } }));
    const i = list.surahs.indexOf(active);
    const next = list.surahs[i + 1];
    if (next) start(next, 1);
    else setActive(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentKey, isPlaying]);

  const start = (s: number, from?: number) => {
    if (!continuousPlay) setContinuousPlay(true);
    setActive(s);
    lastHeard.current = null;
    const v = from ?? list.resume[String(s)] ?? 1;
    setTimeout(() => play(s, Math.min(v, SURAHS[s - 1].versesCount)).catch(() => {}), 50);
  };

  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= list.surahs.length) return;
    const surahs = [...list.surahs];
    [surahs[i], surahs[j]] = [surahs[j], surahs[i]];
    setList({ ...list, surahs });
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader
        title="قائمة الاستماع"
        titleFont="IBMPlexSansArabic_400Regular"
        titleSize={18}
        right={
          <Pressable onPress={() => setAdding(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel="إضافة سورة">
            <Ionicons name="add" size={24} color={colors.gold} />
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {([["/offline", "دون إنترنت", "cloud-download-outline"], ["/recorder", "سجّل تلاوتك", "mic-outline"]] as const).map(([href, label, icon]) => (
            <Pressable key={href} onPress={() => router.push(href)} accessibilityRole="button"
              style={[styles.card, paper.surface("soft"), { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 12 }]}>
              <Ionicons name={icon} size={18} color={colors.gold} />
              <Text style={{ color: colors.textPrimary, fontSize: 14 }}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={[styles.small, { color: colors.textSecondary }]}>
          تُستأنف كل سورة من آخر آية سمعتها، ثم تنتقل القائمة إلى السورة التالية.
        </Text>
        <View style={[styles.card, paper.surface("soft"), { padding: 0, gap: 0 }]}>
          {list.surahs.map((s, i) => {
            const resumeAt = list.resume[String(s)] ?? 1;
            const playing = active === s && currentSurahNum === s && isPlaying;
            return (
              <View key={s} style={[styles.item, { borderBottomColor: colors.border }, playing && { backgroundColor: colors.gold + "14" }]}>
                <Pressable onPress={() => (playing ? stop() : start(s))} hitSlop={8} accessibilityRole="button" accessibilityLabel={playing ? "إيقاف" : `تشغيل ${surahName(s)}`}>
                  <Ionicons name={playing ? "stop-circle" : "play-circle"} size={34} color={colors.gold} />
                </Pressable>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.textPrimary, fontSize: 16, textAlign: "auto" }}>{surahName(s)}</Text>
                  <Text style={[styles.tiny, { color: colors.textMuted }]}>
                    {resumeAt > 1 ? `استئناف من الآية ${resumeAt} / ${SURAHS[s - 1].versesCount}` : `${SURAHS[s - 1].versesCount} آية`}
                  </Text>
                </View>
                {resumeAt > 1 && (
                  <Pressable onPress={() => start(s, 1)} hitSlop={6} accessibilityLabel="من البداية">
                    <Ionicons name="play-skip-back-outline" size={20} color={colors.textMuted} />
                  </Pressable>
                )}
                <Pressable onPress={() => move(i, -1)} hitSlop={6} accessibilityLabel="أعلى"><Ionicons name="arrow-up" size={18} color={colors.textMuted} /></Pressable>
                <Pressable onPress={() => move(i, 1)} hitSlop={6} accessibilityLabel="أسفل"><Ionicons name="arrow-down" size={18} color={colors.textMuted} /></Pressable>
                <Pressable onPress={() => setList({ ...list, surahs: list.surahs.filter((x) => x !== s) })} hitSlop={6} accessibilityLabel="حذف">
                  <Ionicons name="close" size={18} color={colors.textMuted} />
                </Pressable>
              </View>
            );
          })}
        </View>
        <CompareReciters />
      </ScrollView>
      <Modal visible={adding} transparent animationType="fade" onRequestClose={() => setAdding(false)}>
        <Pressable style={styles.backdrop} onPress={() => setAdding(false)}>
          <View style={[styles.sheet, { backgroundColor: colors.bgCard }]}>
            <ScrollView>
              {SURAHS.filter((s) => !list.surahs.includes(s.number)).map((s) => (
                <Pressable key={s.number} onPress={() => { setList({ ...list, surahs: [...list.surahs, s.number] }); setAdding(false); }} style={[styles.option, { borderBottomColor: colors.border }]}>
                  <Text style={{ color: colors.textPrimary, fontSize: 16 }}>{s.number}. {surahName(s.number)}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 12, gap: 12, paddingBottom: 100 },
  card: { borderRadius: 10, padding: 14, gap: 8, overflow: "hidden" },
  item: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  section: { fontSize: 15, fontWeight: "700", textAlign: "auto" },
  small: { fontSize: 13, textAlign: "auto" },
  tiny: { fontSize: 11, textAlign: "auto" },
  chip: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  verseRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  btnRow: { flexDirection: "row", gap: 10 },
  btn: { flex: 1, flexDirection: "row", gap: 6, borderWidth: 1, borderRadius: 10, paddingVertical: 10, alignItems: "center", justifyContent: "center" },
  backdrop: { flex: 1, backgroundColor: "#0008", justifyContent: "center", padding: 24 },
  sheet: { borderRadius: 12, maxHeight: "80%", overflow: "hidden" },
  option: { padding: 14, borderBottomWidth: StyleSheet.hairlineWidth },
});
