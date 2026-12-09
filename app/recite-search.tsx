import React, { useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { SURAHS } from "@/constants/quranData";
import { matchRecitation, type ReciteHit } from "@/utils/reciteMatch";

const surahName = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");

export default function ReciteSearchScreen() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const [listening, setListening] = useState(false);
  const [text, setText] = useState("");
  const [hits, setHits] = useState<ReciteHit[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useSpeechRecognitionEvent("start", () => setListening(true));
  useSpeechRecognitionEvent("end", () => setListening(false));
  useSpeechRecognitionEvent("result", (e) => {
    const t = e.results[0]?.transcript ?? "";
    setText(t);
    if (e.isFinal || t.split(/\s+/).length >= 3) setHits(matchRecitation(t));
  });
  useSpeechRecognitionEvent("error", (e) => {
    setListening(false);
    setError(e.error === "not-allowed" ? "اسمح باستخدام الميكروفون." : e.error === "no-speech" ? "لم أسمع شيئًا، حاول مرة أخرى." : "تعذّر التعرّف على الصوت على هذا الجهاز.");
  });

  const start = async () => {
    setError(null);
    setText("");
    setHits(null);
    try {
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        setError(Platform.OS === "web" ? "متصفحك لا يدعم التعرّف على الصوت؛ جرّب Chrome." : "خدمة التعرّف على الصوت غير متاحة على هذا الجهاز.");
        return;
      }
      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) { setError("اسمح باستخدام الميكروفون."); return; }
      ExpoSpeechRecognitionModule.start({ lang: "ar-SA", interimResults: true, continuous: false, maxAlternatives: 1 });
    } catch {
      setError("تعذّر بدء الاستماع.");
    }
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="ابحث بالتلاوة" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.small, { color: colors.textSecondary, textAlign: "center" }]}>
          اضغط ثم اتلُ آية أو جزءًا منها بوضوح، وسنبحث عنها في المصحف.
        </Text>
        <Pressable onPress={listening ? () => ExpoSpeechRecognitionModule.stop() : start} accessibilityRole="button" accessibilityLabel={listening ? "إيقاف" : "ابدأ الاستماع"}
          style={[styles.mic, { backgroundColor: listening ? colors.error : colors.gold }]}>
          <Ionicons name={listening ? "stop" : "mic"} size={44} color={colors.bgDark} />
        </Pressable>
        <Text style={[styles.small, { color: colors.textMuted, textAlign: "center" }]}>{listening ? "أستمع…" : "اضغط للتلاوة"}</Text>
        {!!text && <Text style={[styles.transcript, { color: colors.textPrimary, borderColor: colors.border }]}>«{text}»</Text>}
        {error && <Text style={[styles.small, { color: colors.error, textAlign: "center" }]}>{error}</Text>}
        {hits && !hits.length && <Text style={[styles.small, { color: colors.textMuted, textAlign: "center" }]}>لم أجد آية مطابقة. حاول بجزء أطول.</Text>}
        {hits?.map((h, i) => {
          const v = SURAHS[h.surah - 1].verses[h.verse - 1];
          return (
            <Pressable key={`${h.surah}:${h.verse}`} onPress={() => router.push({ pathname: "/surah/[id]", params: { id: String(h.surah), verse: String(h.verse) } })}
              accessibilityRole="button" style={[styles.card, paper.surface(i === 0 ? "strong" : "soft"), i === 0 && { borderColor: colors.gold, borderWidth: 1 }]}>
              <View style={styles.row}>
                <Text style={[styles.ref, { color: colors.gold }]}>{surahName(h.surah)} {h.verse}</Text>
                <Text style={[styles.small, { color: colors.textMuted }]}>تطابق {Math.round(Math.min(1, h.score) * 100)}%</Text>
              </View>
              <Text style={[styles.arabic, { color: colors.textPrimary, fontFamily: arabicFontFamily }]} numberOfLines={4}>{v.text}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 60 },
  mic: { width: 110, height: 110, borderRadius: 55, alignSelf: "center", alignItems: "center", justifyContent: "center", marginTop: 8 },
  transcript: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 17, lineHeight: 28, textAlign: "center" },
  card: { borderRadius: 12, padding: 14, gap: 6 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  ref: { fontSize: 15, fontWeight: "700" },
  small: { fontSize: 13, lineHeight: 21 },
  arabic: { fontSize: 21, lineHeight: 40, textAlign: "auto", writingDirection: "rtl" },
});
