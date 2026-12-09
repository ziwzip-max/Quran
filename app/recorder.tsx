import React, { useEffect, useRef, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system/legacy";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useAudio } from "@/contexts/AudioContext";
import { useSurface } from "@/utils/useSurface";
import { useStored } from "@/utils/useStored";
import { SURAHS } from "@/constants/quranData";
import { RECORDINGS_KEY, addRecording, formatDuration, type Recording } from "@/utils/recordings";

const surahName = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");
const DIR = Platform.OS === "web" ? "" : FileSystem.documentDirectory + "recordings/";

function Stepper({ label, value, min, max, onChange, display }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void; display?: string }) {
  const { colors } = useSettings();
  const set = (n: number) => onChange(Math.max(min, Math.min(max, n)));
  return (
    <View style={[styles.stepper, { borderColor: colors.border }]}>
      <Text style={[styles.small, { color: colors.textMuted }]}>{label}</Text>
      <View style={styles.row}>
        <Pressable onPress={() => set(value + 1)} accessibilityRole="button" accessibilityLabel={`${label} +1`} hitSlop={8}><Ionicons name="add-circle-outline" size={26} color={colors.gold} /></Pressable>
        <Text style={[styles.value, { color: colors.textPrimary }]} numberOfLines={1}>{display ?? value}</Text>
        <Pressable onPress={() => set(value - 1)} accessibilityRole="button" accessibilityLabel={`${label} −1`} hitSlop={8}><Ionicons name="remove-circle-outline" size={26} color={colors.gold} /></Pressable>
      </View>
    </View>
  );
}

export default function RecorderScreen() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const { playRange, stop: stopReciter } = useAudio();
  const [list, setList] = useStored<Recording[]>(RECORDINGS_KEY, []);
  const [surah, setSurah] = useState(1);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(7);
  const [rec, setRec] = useState<Audio.Recording | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState<string | null>(null);
  const sound = useRef<Audio.Sound | null>(null);
  const count = SURAHS[surah - 1].verses.length;

  useEffect(() => () => { sound.current?.unloadAsync(); }, []);
  useEffect(() => { if (from > count) setFrom(1); if (to > count || to < from) setTo(Math.min(count, Math.max(from, 1) + 4)); }, [surah, count, from, to]);

  const start = async () => {
    try {
      const perm = await Audio.requestPermissionsAsync();
      if (perm.status !== "granted") {
        Alert.alert("الميكروفون", "اسمح للتطبيق باستخدام الميكروفون لتسجيل تلاوتك.");
        return;
      }
      await stopReciter();
      await sound.current?.unloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY, (st) => setElapsed(st.durationMillis ?? 0));
      setRec(recording);
    } catch {
      Alert.alert("تعذّر التسجيل", "لم يتمكن التطبيق من تشغيل الميكروفون.");
    }
  };

  const finish = async () => {
    if (!rec) return;
    try {
      await rec.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true, staysActiveInBackground: true });
      const tmp = rec.getURI();
      const status = await rec.getStatusAsync();
      if (!tmp) return;
      const id = `${Date.now()}`;
      let uri = tmp;
      if (Platform.OS !== "web") {
        await FileSystem.makeDirectoryAsync(DIR, { intermediates: true }).catch(() => {});
        uri = `${DIR}${id}${tmp.slice(tmp.lastIndexOf("."))}`;
        await FileSystem.moveAsync({ from: tmp, to: uri });
      }
      const { kept, dropped } = addRecording(list, { id, surah, from, to, uri, durationMs: status.durationMillis ?? elapsed, createdAt: Date.now() });
      setList(kept);
      for (const d of dropped) if (Platform.OS !== "web") FileSystem.deleteAsync(d.uri, { idempotent: true }).catch(() => {});
    } finally {
      setRec(null);
      setElapsed(0);
    }
  };

  const play = async (r: Recording) => {
    await stopReciter();
    await sound.current?.unloadAsync();
    if (playing === r.id) { setPlaying(null); return; }
    try {
      const { sound: s } = await Audio.Sound.createAsync({ uri: r.uri }, { shouldPlay: true });
      sound.current = s;
      setPlaying(r.id);
      s.setOnPlaybackStatusUpdate((st) => { if (st.isLoaded && st.didJustFinish) setPlaying(null); });
    } catch {
      Alert.alert("تعذّر التشغيل", "لم يعد هذا التسجيل متاحًا.");
    }
  };

  const remove = (r: Recording) => {
    setList(list.filter((x) => x.id !== r.id));
    if (Platform.OS !== "web") FileSystem.deleteAsync(r.uri, { idempotent: true }).catch(() => {});
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="سجّل تلاوتك" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, paper.surface("strong")]}>
          <View style={styles.row}>
            <Stepper label="السورة" value={surah} min={1} max={114} onChange={(n) => { setSurah(n); setFrom(1); setTo(Math.min(SURAHS[n - 1].verses.length, 5)); }} display={surahName(surah)} />
          </View>
          <View style={styles.row}>
            <Stepper label="من الآية" value={from} min={1} max={count} onChange={(n) => { setFrom(n); if (n > to) setTo(n); }} />
            <Stepper label="إلى الآية" value={to} min={from} max={count} onChange={setTo} />
          </View>
          <Text style={[styles.arabic, { color: colors.textSecondary, fontFamily: arabicFontFamily }]} numberOfLines={3}>
            {SURAHS[surah - 1].verses.slice(from - 1, to).map((v) => v.text.trim()).join(" ۝ ")}
          </Text>
          <View style={styles.row}>
            <Pressable onPress={rec ? finish : start} accessibilityRole="button" accessibilityLabel={rec ? "إيقاف التسجيل" : "ابدأ التسجيل"}
              style={[styles.rec, { backgroundColor: rec ? colors.error : colors.gold }]}>
              <Ionicons name={rec ? "stop" : "mic"} size={22} color={colors.bgDark} />
              <Text style={[styles.recText, { color: colors.bgDark }]}>{rec ? `إيقاف ${formatDuration(elapsed)}` : "ابدأ التسجيل"}</Text>
            </Pressable>
            <Pressable onPress={() => { playRange(surah, from, to, 1, 0).catch(() => {}); }} accessibilityRole="button" accessibilityLabel="استمع إلى القارئ" style={[styles.icon, { borderColor: colors.border }]}>
              <Ionicons name="headset-outline" size={20} color={colors.gold} />
            </Pressable>
          </View>
          <Text style={[styles.small, { color: colors.textMuted }]}>سجّل من حفظك، ثم استمع إلى تسجيلك وقارنه بتلاوة القارئ.</Text>
        </View>

        <Text style={[styles.h, { color: colors.textPrimary }]}>تسجيلاتي ({list.length})</Text>
        {!list.length && <Text style={[styles.small, { color: colors.textMuted }]}>لا تسجيلات بعد.</Text>}
        {list.map((r) => (
          <View key={r.id} style={[styles.card, styles.row, paper.surface("soft")]}>
            <Pressable onPress={() => play(r)} accessibilityRole="button" accessibilityLabel="تشغيل التسجيل" style={[styles.icon, { borderColor: colors.gold }]}>
              <Ionicons name={playing === r.id ? "pause" : "play"} size={20} color={colors.gold} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.textPrimary }]}>{surahName(r.surah)} {r.from === r.to ? r.from : `${r.from}–${r.to}`}</Text>
              <Text style={[styles.small, { color: colors.textMuted }]}>{new Date(r.createdAt).toLocaleDateString("ar-TN-u-nu-latn")} · {formatDuration(r.durationMs)}</Text>
            </View>
            <Pressable onPress={() => { playRange(r.surah, r.from, r.to, 1, 0).catch(() => {}); }} accessibilityRole="button" accessibilityLabel="استمع إلى القارئ" style={[styles.icon, { borderColor: colors.border }]}>
              <Ionicons name="headset-outline" size={18} color={colors.textSecondary} />
            </Pressable>
            <Pressable onPress={() => remove(r)} accessibilityRole="button" accessibilityLabel="حذف" style={[styles.icon, { borderColor: colors.border }]}>
              <Ionicons name="trash-outline" size={18} color={colors.error} />
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 12, gap: 10, paddingBottom: 60 },
  card: { borderRadius: 12, padding: 14, gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepper: { flex: 1, borderWidth: 1, borderRadius: 10, padding: 8, gap: 4, alignItems: "center" },
  value: { fontSize: 16, fontWeight: "700", minWidth: 70, textAlign: "center" },
  h: { fontSize: 16, fontWeight: "700", textAlign: "auto" },
  title: { fontSize: 15, fontWeight: "700", textAlign: "auto" },
  small: { fontSize: 12, textAlign: "auto", lineHeight: 19 },
  arabic: { fontSize: 19, lineHeight: 36, textAlign: "auto", writingDirection: "rtl" },
  rec: { flex: 1, flexDirection: "row", gap: 8, minHeight: 50, borderRadius: 25, alignItems: "center", justifyContent: "center" },
  recText: { fontSize: 16, fontWeight: "700" },
  icon: { width: 44, height: 44, borderWidth: 1, borderRadius: 22, alignItems: "center", justifyContent: "center" },
});
