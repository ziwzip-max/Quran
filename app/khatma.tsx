import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { KHATMA_DAYS, behindBy, dayRange, loadKhatma, planDay, saveKhatma, type Khatma } from "@/utils/khatma";
import { TOTAL_PAGES } from "@/utils/pages";

const REMINDER_ID = "khatma-daily";

async function setReminder(hour: number | null) {
  if (Platform.OS === "web") return;
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => {});
  if (hour === null) return;
  const perm = await Notifications.requestPermissionsAsync();
  if (perm.status !== "granted") return;
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: { title: "الختمة", body: "حان وقت ورد اليوم من الختمة", data: { url: "/khatma" } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute: 0 },
  });
}

export default function KhatmaScreen() {
  const { colors } = useSettings();
  const paper = useSurface();
  const [k, setK] = useState<Khatma | null>(null);
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadKhatma().then((v) => { setK(v); setLoaded(true); });
    }, []),
  );

  const save = async (next: Khatma | null) => {
    setK(next);
    await saveKhatma(next);
  };

  const start = (days: number) => save({ startedAt: Date.now(), days, donePage: 0, reminderHour: null });

  const openPages = async (page: number) => {
    await AsyncStorage.setItem("al_hifz_mushaf_jump_target", JSON.stringify({ type: "page", num: page }));
    router.push("/mushaf");
  };

  if (!loaded) return <View style={[styles.fill, { backgroundColor: colors.bgDark }]}><ScreenHeader title="الختمة" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} /></View>;

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="الختمة" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} right={<Pressable onPress={() => router.push("/group-khatma")} hitSlop={10} accessibilityRole="button" accessibilityLabel="ختمة جماعية"><Ionicons name="people-outline" size={22} color={colors.gold} /></Pressable>} />
      <ScrollView contentContainerStyle={styles.content}>
        {!k ? (
          <>
            <Text style={[styles.text, { color: colors.textSecondary }]}>اختر مدة ختم القرآن، وسيُوزَّع المصحف (604 صفحة) على الأيام بالتساوي.</Text>
            {KHATMA_DAYS.map((d) => (
              <Pressable key={d} onPress={() => start(d)} style={[styles.card, paper.surface("soft")]} accessibilityRole="button">
                <Text style={[styles.big, { color: colors.gold }]}>{d} يومًا</Text>
                <Text style={[styles.text, { color: colors.textSecondary }]}>نحو {Math.ceil(TOTAL_PAGES / d)} صفحة يوميًا</Text>
              </Pressable>
            ))}
          </>
        ) : (
          (() => {
            const day = planDay(k);
            const [from, to] = dayRange(k.days, day);
            const behind = behindBy(k);
            const pct = Math.round((k.donePage / TOTAL_PAGES) * 100);
            const finished = k.donePage >= TOTAL_PAGES;
            return (
              <>
                <View style={[styles.card, paper.surface("soft")]}>
                  <Text style={[styles.text, { color: colors.textSecondary }]}>اليوم {day + 1} من {k.days}</Text>
                  {finished ? (
                    <Text style={[styles.big, { color: colors.success }]}>تقبّل الله، أتممت الختمة 🎉</Text>
                  ) : (
                    <>
                      <Text style={[styles.big, { color: colors.gold }]}>الصفحات {from} – {to}</Text>
                      <Text style={[styles.text, { color: behind > 0 ? colors.rubric : colors.success }]}>
                        {behind > 0 ? `متأخر ${behind} صفحة عن الخطة` : behind < 0 ? `متقدم ${-behind} صفحة على الخطة` : "على الخطة تمامًا"}
                      </Text>
                    </>
                  )}
                  <View style={[styles.track, { backgroundColor: colors.border }]}>
                    <View style={[styles.fillBar, { width: `${pct}%`, backgroundColor: colors.gold }]} />
                  </View>
                  <Text style={[styles.text, { color: colors.textMuted }]}>{pct}% • {k.donePage} / {TOTAL_PAGES} صفحة</Text>
                </View>

                {!finished && (
                  <>
                    <Pressable onPress={() => openPages(Math.max(k.donePage + 1, 1))} style={[styles.primary, { backgroundColor: colors.gold }]} accessibilityRole="button">
                      <Text style={[styles.primaryText, { color: colors.bgDark }]}>متابعة القراءة في المصحف (ص {Math.min(k.donePage + 1, TOTAL_PAGES)})</Text>
                    </Pressable>
                    <Pressable onPress={() => save({ ...k, donePage: to })} style={[styles.card, paper.surface("soft")]} accessibilityRole="button">
                      <Text style={[styles.text, { color: colors.gold, fontWeight: "700" }]}>أتممت ورد اليوم (حتى صفحة {to})</Text>
                    </Pressable>
                  </>
                )}

                {Platform.OS !== "web" && (
                  <View style={[styles.card, styles.rowCard, paper.surface("soft")]}>
                    <Switch
                      value={k.reminderHour !== null}
                      onValueChange={async (on) => {
                        const hour = on ? 20 : null;
                        await setReminder(hour);
                        await save({ ...k, reminderHour: hour });
                      }}
                      trackColor={{ true: colors.gold, false: colors.border }}
                    />
                    <Text style={[styles.text, { color: colors.textPrimary }]}>تذكير يومي الساعة 20:00</Text>
                  </View>
                )}

                <Pressable onPress={async () => { await setReminder(null); await save(null); }} style={styles.link} accessibilityRole="button">
                  <Text style={{ color: colors.textMuted, fontSize: 13 }}>إلغاء الخطة وبدء خطة جديدة</Text>
                </Pressable>
              </>
            );
          })()
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 14, gap: 12, paddingBottom: 60 },
  card: { padding: 16, borderRadius: 10, alignItems: "center", gap: 6 },
  rowCard: { flexDirection: "row", justifyContent: "space-between" },
  big: { fontSize: 24, fontWeight: "700", textAlign: "center" },
  text: { fontSize: 15, textAlign: "auto" },
  track: { height: 8, borderRadius: 4, alignSelf: "stretch", overflow: "hidden", marginTop: 6 },
  fillBar: { height: 8 },
  primary: { padding: 14, borderRadius: 10, alignItems: "center" },
  primaryText: { fontSize: 16, fontWeight: "700" },
  link: { alignItems: "center", padding: 10 },
});
