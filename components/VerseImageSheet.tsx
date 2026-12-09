// Share a verse as a picture: a styled card captured with react-native-view-shot.
// The web build (no capture there) and any failure fall back to sharing the text.
import React, { useRef, useState } from "react";
import { Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Sharing from "expo-sharing";
import { captureRef } from "react-native-view-shot";
import { useSettings } from "@/contexts/SettingsContext";
import { shareText, verseShareText } from "@/utils/share";

export interface ShareVerse {
  text: string;
  surahName: string;
  surah: number;
  verse: number;
}

const STYLES = [
  { key: "night", bg: "#0F1A17", fg: "#F3EBD3", accent: "#C9A44C" },
  { key: "paper", bg: "#F6EFDD", fg: "#2A2418", accent: "#8A6A1F" },
  { key: "sea", bg: "#123247", fg: "#EAF4F8", accent: "#7CC4D8" },
] as const;

export function VerseImageSheet({ verse, onClose, onCopied }: { verse: ShareVerse | null; onClose: () => void; onCopied?: () => void }) {
  const { colors, arabicFontFamily } = useSettings();
  const card = useRef<View>(null);
  const [look, setLook] = useState(0);
  const [busy, setBusy] = useState(false);
  const canImage = Platform.OS !== "web";
  const st = STYLES[look];

  const asText = async () => {
    if (!verse) return;
    const how = await shareText(verseShareText(verse.text, verse.surahName, verse.surah, verse.verse));
    if (how === "copied") onCopied?.();
    onClose();
  };
  const asImage = async () => {
    if (!verse || !card.current) return;
    setBusy(true);
    try {
      const uri = await captureRef(card, { format: "png", quality: 1, result: "tmpfile" });
      await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "مشاركة الآية" });
      onClose();
    } catch {
      await asText();
    } finally {
      setBusy(false);
    }
  };

  const long = (verse?.text.length ?? 0) > 260;
  return (
    <Modal visible={verse !== null} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: colors.bgCard, borderColor: colors.border }]} onPress={() => {}}>
          {verse && (
            <View ref={card} collapsable={false} style={[styles.card, { backgroundColor: st.bg, borderColor: st.accent }]}>
              <Text style={[styles.orn, { color: st.accent }]}>۞</Text>
              <Text style={[styles.verse, { color: st.fg, fontFamily: arabicFontFamily, fontSize: long ? 19 : 25, lineHeight: long ? 36 : 48 }]}>
                {verse.text.trim()}
              </Text>
              <Text style={[styles.ref, { color: st.accent }]}>{verse.surahName} · {verse.verse}</Text>
              <Text style={[styles.brand, { color: st.fg + "99" }]}>الحفظ · Al-Hifz</Text>
            </View>
          )}
          <View style={styles.looks}>
            {STYLES.map((s, i) => (
              <Pressable key={s.key} onPress={() => setLook(i)} accessibilityRole="button" accessibilityLabel={`نمط ${i + 1}`}
                style={[styles.swatch, { backgroundColor: s.bg, borderColor: i === look ? colors.gold : s.accent }, i === look && { borderWidth: 3 }]} />
            ))}
          </View>
          <View style={styles.actions}>
            {canImage && (
              <Pressable onPress={asImage} disabled={busy} accessibilityRole="button" style={[styles.btn, { backgroundColor: colors.gold, opacity: busy ? 0.6 : 1 }]}>
                <Ionicons name="image-outline" size={18} color={colors.bgDark} />
                <Text style={[styles.btnText, { color: colors.bgDark }]}>مشاركة كصورة</Text>
              </Pressable>
            )}
            <Pressable onPress={asText} accessibilityRole="button" style={[styles.btn, { borderWidth: 1, borderColor: colors.gold }]}>
              <Ionicons name="text-outline" size={18} color={colors.gold} />
              <Text style={[styles.btnText, { color: colors.gold }]}>مشاركة كنص</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "#0009", justifyContent: "center", padding: 16 },
  sheet: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 12, maxWidth: 480, width: "100%", alignSelf: "center" },
  card: { borderRadius: 14, borderWidth: 1.5, paddingVertical: 26, paddingHorizontal: 20, alignItems: "center", gap: 14 },
  orn: { fontSize: 26 },
  verse: { textAlign: "center", writingDirection: "rtl" },
  ref: { fontSize: 16, fontWeight: "700" },
  brand: { fontSize: 11, letterSpacing: 1 },
  looks: { flexDirection: "row", gap: 12, justifyContent: "center" },
  swatch: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5 },
  actions: { flexDirection: "row", gap: 8 },
  btn: { flex: 1, flexDirection: "row", gap: 6, borderRadius: 12, minHeight: 46, alignItems: "center", justifyContent: "center" },
  btnText: { fontSize: 15, fontWeight: "700" },
});
