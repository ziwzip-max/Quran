import React, { useEffect, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { useSettings } from "@/contexts/SettingsContext";
import { usePrayerSettings } from "@/utils/prayerSettings";
import { TUNISIA_CITIES } from "@/utils/prayerTimes";
import { RECITERS_LIST } from "@/constants/themes";
import { requestNotificationPermissions } from "@/utils/notifications";

export const ONBOARDED_KEY = "al_hifz_onboarded";
const SIZES = [24, 28, 32, 36, 42];
const STEPS = 4;

/**
 * First-launch setup: city (prayer times), reciter, text size and alerts.
 * Shown once; people who already used the app (settings saved) skip it.
 */
export function Onboarding() {
  const { colors, reciterId, setReciterId, arabicFontSize, setArabicFontSize, arabicFontFamily, setNotifEnabled } = useSettings();
  const { settings: prayer, update } = usePrayerSettings();
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);
  const [alerts, setAlerts] = useState(true);

  useEffect(() => {
    AsyncStorage.multiGet([ONBOARDED_KEY, "al_hifz_settings"]).then(([[, done], [, settings]]) => {
      if (done) return;
      if (settings) { AsyncStorage.setItem(ONBOARDED_KEY, "1").catch(() => {}); return; }
      setVisible(true);
    }).catch(() => {});
  }, []);

  const finish = async () => {
    setVisible(false);
    AsyncStorage.setItem(ONBOARDED_KEY, "1").catch(() => {});
    if (alerts && Platform.OS !== "web") {
      const ok = await requestNotificationPermissions().catch(() => false);
      if (ok) {
        setNotifEnabled(true);
        update({ alerts: true }).catch(() => {});
      }
    }
  };

  const chip = (selected: boolean) => [styles.chip, { borderColor: selected ? colors.gold : colors.border, backgroundColor: selected ? colors.gold + "22" : "transparent" }];
  const city = prayer.place.kind === "city" ? prayer.place.id : null;

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={finish}>
      <View style={[styles.fill, { backgroundColor: colors.bgDark, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.dots}>
          {Array.from({ length: STEPS }, (_, i) => (
            <View key={i} style={[styles.dot, { backgroundColor: i === step ? colors.gold : colors.border }]} />
          ))}
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          {step === 0 && (
            <>
              <Ionicons name="book" size={56} color={colors.gold} style={{ alignSelf: "center" }} />
              <Text style={[styles.title, { color: colors.textPrimary }]}>أهلاً بك في الحفظ</Text>
              <Text style={[styles.body, { color: colors.textSecondary }]}>
                اقرأ القرآن واحفظه وراجعه، مع أوقات الصلاة في ولايتك والأذكار والتقويم. خطوات قليلة لضبط التطبيق.
              </Text>
              <Text style={[styles.label, { color: colors.gold }]}>ولايتك (لأوقات الصلاة)</Text>
              <View style={styles.wrap}>
                {TUNISIA_CITIES.map((c) => (
                  <Pressable key={c.id} onPress={() => update({ place: { kind: "city", id: c.id } })} style={chip(city === c.id)}>
                    <Text style={{ color: city === c.id ? colors.gold : colors.textSecondary }}>{c.name}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
          {step === 1 && (
            <>
              <Text style={[styles.title, { color: colors.textPrimary }]}>القارئ</Text>
              <Text style={[styles.body, { color: colors.textSecondary }]}>يمكنك تغييره لاحقًا من الإعدادات.</Text>
              {RECITERS_LIST.map((r) => (
                <Pressable key={r.id} onPress={() => setReciterId(r.id)} style={[styles.row, { borderColor: reciterId === r.id ? colors.gold : colors.border }]}>
                  <Ionicons name={reciterId === r.id ? "radio-button-on" : "radio-button-off"} size={20} color={reciterId === r.id ? colors.gold : colors.textMuted} />
                  <Text style={{ color: colors.textPrimary, fontSize: 16 }}>{r.labelAr}</Text>
                </Pressable>
              ))}
            </>
          )}
          {step === 2 && (
            <>
              <Text style={[styles.title, { color: colors.textPrimary }]}>حجم الخط</Text>
              <Text style={[styles.preview, { color: colors.textPrimary, fontSize: arabicFontSize, lineHeight: arabicFontSize * 1.9, fontFamily: arabicFontFamily }]}>
                ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ
              </Text>
              <View style={styles.wrap}>
                {SIZES.map((sz) => (
                  <Pressable key={sz} onPress={() => setArabicFontSize(sz)} style={chip(arabicFontSize === sz)}>
                    <Text style={{ color: arabicFontSize === sz ? colors.gold : colors.textSecondary }}>{sz}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
          {step === 3 && (
            <>
              <Text style={[styles.title, { color: colors.textPrimary }]}>التنبيهات</Text>
              <View style={[styles.row, { borderColor: colors.border, justifyContent: "space-between" }]}>
                <Text style={{ color: colors.textPrimary, fontSize: 15, flex: 1, textAlign: "auto" }}>تنبيهات أوقات الصلاة وتذكير المراجعة اليومي</Text>
                <Switch value={alerts} onValueChange={setAlerts} trackColor={{ true: colors.gold + "88", false: colors.border }} thumbColor={alerts ? colors.gold : colors.textMuted} />
              </View>
              <Text style={[styles.body, { color: colors.textMuted }]}>
                {Platform.OS === "web" ? "التنبيهات متاحة في تطبيق أندرويد." : "سيطلب أندرويد الإذن بعرض الإشعارات."}
              </Text>
            </>
          )}
        </ScrollView>
        <View style={styles.footer}>
          {step > 0 ? (
            <Pressable onPress={() => setStep(step - 1)} style={[styles.btn, { borderColor: colors.border }]}>
              <Text style={{ color: colors.textSecondary }}>السابق</Text>
            </Pressable>
          ) : (
            <Pressable onPress={finish} style={[styles.btn, { borderColor: colors.border }]}>
              <Text style={{ color: colors.textSecondary }}>تخطٍّ</Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => (step < STEPS - 1 ? setStep(step + 1) : finish())}
            style={[styles.btn, { borderColor: colors.gold, backgroundColor: colors.gold }]}
            accessibilityRole="button"
          >
            <Text style={{ color: colors.bgDark, fontWeight: "700" }}>{step < STEPS - 1 ? "التالي" : "ابدأ"}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, paddingHorizontal: 18 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, marginBottom: 12 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  content: { gap: 14, paddingBottom: 20 },
  title: { fontSize: 24, fontWeight: "700", textAlign: "center", fontFamily: "IBMPlexSansArabic_700Bold" },
  body: { fontSize: 15, lineHeight: 24, textAlign: "center" },
  label: { fontSize: 15, fontWeight: "700", textAlign: "auto", marginTop: 8 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 7 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderRadius: 10, padding: 12 },
  preview: { textAlign: "center", marginVertical: 12 },
  footer: { flexDirection: "row", gap: 10 },
  btn: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 13, alignItems: "center" },
});
