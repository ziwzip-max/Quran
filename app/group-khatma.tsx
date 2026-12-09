import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { useStored } from "@/utils/useStored";
import { shareText } from "@/utils/share";
import { HIZB_START } from "@/constants/quranMeta";
import { GROUP_KHATMA_KEY, newGroupKhatma, portions, shareMessage, type GroupKhatma } from "@/utils/groupKhatma";

export default function GroupKhatmaScreen() {
  const { colors } = useSettings();
  const paper = useSurface();
  const [g, setG] = useStored<GroupKhatma | null>(GROUP_KHATMA_KEY, null);
  const [title, setTitle] = useState("");
  const [names, setNames] = useState<string[]>(["", ""]);

  const openJuz = (j: number) => {
    const h = HIZB_START[(j - 1) * 2];
    router.push({ pathname: "/surah/[id]", params: { id: String(h.surah), verse: String(h.verse) } });
  };

  if (!g) {
    return (
      <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
        <ScreenHeader title="ختمة جماعية" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={[styles.small, { color: colors.textSecondary }]}>
            اكتب أسماء المشاركين، فتُقسَّم الأجزاء الثلاثون بينهم بالتساوي. شارك القائمة في مجموعة العائلة أو الأصدقاء، وحدّث التقدم هنا ثم أعد مشاركته.
          </Text>
          <TextInput value={title} onChangeText={setTitle} placeholder="اسم الختمة (مثلًا: ختمة رمضان للعائلة)" placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.textPrimary, borderColor: colors.border }]} />
          {names.map((n, i) => (
            <View key={i} style={styles.row}>
              <TextInput value={n} onChangeText={(t) => setNames(names.map((x, k) => (k === i ? t : x)))} placeholder={`المشارك ${i + 1}`} placeholderTextColor={colors.textMuted}
                style={[styles.input, { flex: 1, color: colors.textPrimary, borderColor: colors.border }]} />
              {names.length > 1 && (
                <Pressable onPress={() => setNames(names.filter((_, k) => k !== i))} accessibilityRole="button" accessibilityLabel="حذف" hitSlop={8}>
                  <Ionicons name="close-circle-outline" size={22} color={colors.textMuted} />
                </Pressable>
              )}
            </View>
          ))}
          {names.length < 30 && (
            <Pressable onPress={() => setNames([...names, ""])} accessibilityRole="button" style={[styles.ghost, { borderColor: colors.border }]}>
              <Ionicons name="person-add-outline" size={18} color={colors.gold} />
              <Text style={{ color: colors.gold }}>مشارك آخر</Text>
            </Pressable>
          )}
          <Pressable disabled={!names.some((x) => x.trim())} onPress={() => setG(newGroupKhatma(title, names))} accessibilityRole="button"
            style={[styles.primary, { backgroundColor: colors.gold, opacity: names.some((x) => x.trim()) ? 1 : 0.5 }]}>
            <Text style={[styles.primaryText, { color: colors.bgDark }]}>وزّع الأجزاء</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  const doneCount = g.done.filter(Boolean).length;
  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title={g.title} titleFont="IBMPlexSansArabic_400Regular" titleSize={18}
        right={<Pressable onPress={() => shareText(shareMessage(g))} hitSlop={10} accessibilityRole="button" accessibilityLabel="مشاركة"><Ionicons name="share-social-outline" size={22} color={colors.gold} /></Pressable>} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, paper.surface("strong")]}>
          <Text style={[styles.big, { color: colors.gold }]}>{doneCount}/30</Text>
          <View style={[styles.bar, { backgroundColor: colors.border }]}>
            <View style={{ width: `${(doneCount / 30) * 100}%`, height: "100%", backgroundColor: colors.gold }} />
          </View>
          {doneCount === 30 && <Text style={[styles.small, { color: colors.success, textAlign: "center" }]}>تمّت الختمة، تقبّل الله منكم. لا تنسوا دعاء الختم.</Text>}
        </View>
        {portions(g).map((p) => (
          <View key={p.name} style={[styles.card, paper.surface("soft")]}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>{p.name}</Text>
            <View style={styles.wrap}>
              {p.juz.map((j) => {
                const done = g.done[j - 1];
                return (
                  <Pressable key={j} onPress={() => setG({ ...g, done: g.done.map((d, k) => (k === j - 1 ? !d : d)) })} onLongPress={() => openJuz(j)}
                    accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={`الجزء ${j}`}
                    style={[styles.juz, { borderColor: done ? colors.success : colors.border, backgroundColor: done ? colors.success + "22" : "transparent" }]}>
                    <Text style={{ color: done ? colors.success : colors.textPrimary, fontWeight: "700" }}>{j}</Text>
                    {done && <Ionicons name="checkmark" size={14} color={colors.success} />}
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
        <Text style={[styles.small, { color: colors.textMuted }]}>اضغط على الجزء لتعليمه مقروءًا، واضغط مطوّلًا لفتحه.</Text>
        <Pressable onPress={() => setG(null)} accessibilityRole="button" style={[styles.ghost, { borderColor: colors.border }]}>
          <Text style={{ color: colors.textSecondary }}>ختمة جديدة</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 12, gap: 10, paddingBottom: 60 },
  card: { borderRadius: 12, padding: 14, gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  title: { fontSize: 16, fontWeight: "700", textAlign: "auto" },
  small: { fontSize: 13, lineHeight: 21, textAlign: "auto" },
  big: { fontSize: 30, fontWeight: "800", textAlign: "center" },
  bar: { height: 8, borderRadius: 4, overflow: "hidden" },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, textAlign: "right" },
  juz: { minWidth: 48, height: 44, borderWidth: 1, borderRadius: 10, flexDirection: "row", gap: 2, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  ghost: { flexDirection: "row", gap: 6, borderWidth: 1, borderRadius: 12, minHeight: 44, alignItems: "center", justifyContent: "center" },
  primary: { borderRadius: 12, minHeight: 48, alignItems: "center", justifyContent: "center" },
  primaryText: { fontSize: 16, fontWeight: "700" },
});
