import React, { useEffect, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useBookmarks } from "@/contexts/BookmarksContext";
import { useMastery } from "@/contexts/MasteryContext";
import { useSurface } from "@/utils/useSurface";
import { resetAnnotations } from "@/utils/annotations";
import { DEFAULT_PROFILES, addProfile, loadProfiles, removeProfile, switchProfile, type Profiles } from "@/utils/profiles";

export default function ProfilesScreen() {
  const { colors, reloadFromStorage: reloadSettings } = useSettings();
  const { reloadFromStorage: reloadBookmarks } = useBookmarks();
  const { reloadFromStorage: reloadMastery } = useMastery();
  const paper = useSurface();
  const [p, setP] = useState<Profiles>(DEFAULT_PROFILES);
  const [name, setName] = useState("");
  const [kid, setKid] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { loadProfiles().then(setP); }, []);

  const go = async (id: string) => {
    setBusy(true);
    try {
      const next = await switchProfile(id);
      resetAnnotations();
      await Promise.all([reloadSettings(), reloadBookmarks(), reloadMastery()]);
      setP(next);
      const prof = next.list.find((x) => x.id === id);
      router.replace(prof?.kid ? "/kids" : "/");
    } finally {
      setBusy(false);
    }
  };

  const del = (id: string, label: string) => {
    const run = async () => setP(await removeProfile(id));
    if (Platform.OS === "web") { run(); return; }
    Alert.alert("حذف الملف", `ستُحذف بيانات «${label}» من هذا الجهاز.`, [
      { text: "إلغاء", style: "cancel" },
      { text: "حذف", style: "destructive", onPress: run },
    ]);
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="الملفات الشخصية" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.small, { color: colors.textSecondary }]}>
          لكل فرد من العائلة ملفه: حفظه ومراجعته وعلاماته وإعداداته، على الجهاز نفسه.
        </Text>
        {p.list.map((x) => {
          const active = x.id === p.active;
          return (
            <View key={x.id} style={[styles.card, styles.row, paper.surface(active ? "strong" : "soft"), active && { borderColor: colors.gold, borderWidth: 1 }]}>
              <View style={[styles.avatar, { backgroundColor: x.kid ? "#E9A23B" : colors.gold }]}>
                {x.kid ? <Ionicons name="happy-outline" size={22} color="#fff" /> : <Text style={styles.avatarText}>{x.name.slice(0, 1)}</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: colors.textPrimary }]}>{x.name}</Text>
                <Text style={[styles.small, { color: colors.textMuted }]}>{active ? "الملف الحالي" : x.kid ? "وضع الأطفال" : "ملف"}</Text>
              </View>
              {!active && (
                <>
                  <Pressable disabled={busy} onPress={() => go(x.id)} accessibilityRole="button" style={[styles.btn, { backgroundColor: colors.gold }]}>
                    <Text style={{ color: colors.bgDark, fontWeight: "700" }}>انتقل</Text>
                  </Pressable>
                  <Pressable onPress={() => del(x.id, x.name)} accessibilityRole="button" accessibilityLabel={`حذف ${x.name}`} hitSlop={8}>
                    <Ionicons name="trash-outline" size={20} color={colors.error} />
                  </Pressable>
                </>
              )}
            </View>
          );
        })}

        <View style={[styles.card, paper.surface("soft")]}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>ملف جديد</Text>
          <TextInput value={name} onChangeText={setName} placeholder="الاسم" placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.textPrimary, borderColor: colors.border }]} />
          <View style={styles.row}>
            <Text style={[styles.body, { color: colors.textPrimary, flex: 1 }]}>ملف طفل (واجهة مبسطة لجزء عمّ)</Text>
            <Switch value={kid} onValueChange={setKid} trackColor={{ false: colors.bgDark, true: colors.gold + "80" }} thumbColor={kid ? colors.gold : colors.textMuted} />
          </View>
          <Pressable onPress={async () => { setP(await addProfile(name, kid)); setName(""); setKid(false); }} accessibilityRole="button" style={[styles.add, { borderColor: colors.gold }]}>
            <Ionicons name="person-add-outline" size={18} color={colors.gold} />
            <Text style={{ color: colors.gold, fontWeight: "700" }}>إضافة</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 12, gap: 10, paddingBottom: 60 },
  card: { borderRadius: 12, padding: 14, gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontSize: 18, fontWeight: "700" },
  title: { fontSize: 16, fontWeight: "700", textAlign: "auto" },
  body: { fontSize: 14, textAlign: "auto" },
  small: { fontSize: 12, lineHeight: 19, textAlign: "auto" },
  btn: { borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, textAlign: "right" },
  add: { flexDirection: "row", gap: 6, borderWidth: 1, borderRadius: 12, minHeight: 44, alignItems: "center", justifyContent: "center" },
});
