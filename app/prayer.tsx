import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { usePrayerSettings, type AlertPrayer } from "@/utils/prayerSettings";
import {
  TUNISIA_CITIES, PRAYER_LABEL, PRAYER_ORDER, computeTimes, formatCountdown, formatTime,
  nearestCity, nextPrayer, placeInfo, qiblaBearing,
} from "@/utils/prayerTimes";
import { formatHijri, hijriDate, specialDayOf } from "@/utils/hijri";
import { useStored } from "@/utils/useStored";
import { PRAYERS, PRAYER_LOG_KEY, PRAYER_NAMES, localDay, prayerStats, togglePrayer, type LoggedPrayer, type PrayerLog } from "@/utils/worship";
import { PrayerMonth } from "@/components/PrayerMonth";

const HEADER_FONT = "IBMPlexSansArabic_400Regular";

function Compass({ bearing }: { bearing: number }) {
  const { colors } = useSettings();
  const [heading, setHeading] = useState<number | null>(null);

  useEffect(() => {
    if (Platform.OS === "web") return;
    let sub: { remove: () => void } | undefined;
    (async () => {
      try {
        const { Magnetometer } = await import("expo-sensors");
        if (!(await Magnetometer.isAvailableAsync())) return;
        Magnetometer.setUpdateInterval(150);
        sub = Magnetometer.addListener(({ x, y }) => {
          const angle = (Math.atan2(y, x) * 180) / Math.PI;
          setHeading((angle - 90 + 360) % 360);
        });
      } catch {}
    })();
    return () => sub?.remove();
  }, []);

  const needle = heading === null ? bearing : (bearing - heading + 360) % 360;
  const aligned = heading !== null && Math.min(needle, 360 - needle) < 5;
  return (
    <View style={styles.compassWrap}>
      <View style={[styles.compass, { borderColor: aligned ? colors.success : colors.border }]}>
        <Text style={[styles.north, { color: colors.textMuted }]}>N</Text>
        <View style={[styles.needleBox, { transform: [{ rotate: `${needle}deg` }] }]}>
          <Ionicons name="arrow-up" size={52} color={aligned ? colors.success : colors.gold} />
        </View>
      </View>
      <Text style={[styles.small, { color: colors.textSecondary }]}>
        القبلة {Math.round(bearing)}° من الشمال
        {heading === null ? (Platform.OS === "web" ? "" : " • حرّك الهاتف لمعايرة البوصلة") : aligned ? " • أنت في اتجاه القبلة" : ""}
      </Text>
    </View>
  );
}

function Row({ label, value, onValue }: { label: string; value: boolean; onValue: (v: boolean) => void }) {
  const { colors } = useSettings();
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>{label}</Text>
      <Switch value={value} onValueChange={onValue} trackColor={{ true: colors.gold, false: colors.border }} />
    </View>
  );
}

export default function PrayerScreen() {
  const { colors } = useSettings();
  const paper = useSurface();
  const { settings, update } = usePrayerSettings();
  const [now, setNow] = useState(() => new Date());
  const [picker, setPicker] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 20000);
    return () => clearInterval(id);
  }, []);

  const place = placeInfo(settings.place);
  const times = useMemo(() => computeTimes(place.lat, place.lon, now), [place.lat, place.lon, now]);
  const next = useMemo(() => nextPrayer(place.lat, place.lon, now), [place.lat, place.lon, now]);
  const hijri = hijriDate(now, settings.hijriOffset);
  const special = specialDayOf(hijri);
  const bearing = qiblaBearing(place.lat, place.lon);
  const [log, setLog] = useStored<PrayerLog>(PRAYER_LOG_KEY, {});
  const today = localDay(now.getTime());
  const week = prayerStats(log, 7, today);
  const month = prayerStats(log, 30, today);

  const locate = useCallback(async () => {
    setLocating(true);
    try {
      const Location = await import("expo-location");
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("الموقع", "لم يتم السماح بالوصول إلى الموقع. يمكنك اختيار الولاية يدويًا.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
      const city = nearestCity(pos.coords.latitude, pos.coords.longitude);
      await update({ place: { kind: "gps", lat: pos.coords.latitude, lon: pos.coords.longitude, label: `${city.name} (موقعي)` } });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setPicker(false);
    } catch {
      Alert.alert("الموقع", "تعذّر تحديد الموقع. اختر الولاية يدويًا.");
    } finally {
      setLocating(false);
    }
  }, [update]);

  const alertRows: { key: AlertPrayer; label: string }[] = (["fajr", "dhuhr", "asr", "maghrib", "isha"] as const).map((k) => ({
    key: k,
    label: PRAYER_LABEL[k],
  }));

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="أوقات الصلاة" titleFont={HEADER_FONT} titleSize={18} />
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => setPicker(true)} style={[styles.card, paper.surface("soft")]} accessibilityRole="button">
          <Ionicons name="chevron-back" size={18} color={colors.textMuted} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.place, { color: colors.textPrimary }]}>{place.name}</Text>
            <Text style={[styles.small, { color: colors.textSecondary }]}>
              {formatHijri(hijri)}
              {special ? ` • ${special}` : ""}
            </Text>
          </View>
          <Ionicons name="location-outline" size={22} color={colors.gold} />
        </Pressable>

        <View style={[styles.card, styles.nextCard, { backgroundColor: colors.bgCard, borderColor: colors.gold + "70" }]}>
          <Text style={[styles.small, { color: colors.textSecondary }]}>الصلاة القادمة</Text>
          <Text style={[styles.nextName, { color: colors.gold }]}>{PRAYER_LABEL[next.key]}</Text>
          <Text style={[styles.nextTime, { color: colors.textPrimary }]}>{formatTime(next.time)}</Text>
          <Text style={[styles.small, { color: colors.textSecondary }]}>بعد {formatCountdown(next.time.getTime() - now.getTime())}</Text>
        </View>

        <View style={[styles.list, paper.surface("soft")]}>
          {PRAYER_ORDER.map((k) => {
            const isNext = k === next.key;
            return (
              <View key={k} style={[styles.timeRow, { borderBottomColor: colors.border }, isNext && { backgroundColor: colors.gold + "18" }]}>
                <Text style={[styles.timeValue, { color: isNext ? colors.gold : colors.textPrimary }]}>{formatTime(times[k])}</Text>
                <View style={styles.labelBox}>
                  {(PRAYERS as readonly string[]).includes(k) && (() => {
                    const mark = log[today]?.[k as LoggedPrayer];
                    return (
                      <Pressable
                        onPress={() => { setLog((l) => togglePrayer(l, today, k as LoggedPrayer)); Haptics.selectionAsync().catch(() => {}); }}
                        hitSlop={8}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: !!mark }}
                        accessibilityLabel={`صليت ${PRAYER_LABEL[k]}${mark === "late" ? " قضاءً" : ""}`}
                      >
                        <Ionicons
                          name={mark === "on_time" ? "checkmark-circle" : mark === "late" ? "time" : "ellipse-outline"}
                          size={22}
                          color={mark === "on_time" ? colors.success : mark === "late" ? colors.gold : colors.textMuted}
                        />
                      </Pressable>
                    );
                  })()}
                  <Text style={[styles.timeLabel, { color: isNext ? colors.gold : colors.textPrimary }]}>{PRAYER_LABEL[k]}</Text>
                </View>
              </View>
            );
          })}
        </View>

        <Text style={[styles.small, { color: colors.textMuted }]}>اضغط على الدائرة بعد أداء الصلاة: مرة في وقتها، مرتين قضاءً.</Text>

        <Text style={[styles.section, { color: colors.gold }]}>سجل الصلوات</Text>
        <View style={[styles.list, paper.surface("soft"), { padding: 14, gap: 6 }]}>
          <Text style={[styles.small, { color: colors.textPrimary }]}>
            آخر 7 أيام: {week.done}/35 صلاة • في وقتها {week.onTime}
          </Text>
          <Text style={[styles.small, { color: colors.textPrimary }]}>
            آخر 30 يوماً: {month.done}/150 صلاة • في وقتها {month.onTime}
          </Text>
          <Text style={[styles.small, { color: colors.gold }]}>أيام متتالية بالصلوات الخمس: {week.streak}</Text>
          {PRAYERS.map((p) => (
            <View key={p} style={styles.statRow}>
              <Text style={[styles.small, { color: colors.textSecondary, width: 52 }]}>{PRAYER_NAMES[p]}</Text>
              <View style={[styles.statTrack, { backgroundColor: colors.border }]}>
                <View style={{ width: `${(month.perPrayer[p] / 30) * 100}%`, height: 8, backgroundColor: colors.success }} />
              </View>
              <Text style={[styles.small, { color: colors.textMuted, width: 40 }]}>{month.perPrayer[p]}/30</Text>
            </View>
          ))}
          <PrayerMonth log={log} today={today} />
        </View>

        <Text style={[styles.section, { color: colors.gold }]}>اتجاه القبلة</Text>
        <View style={[styles.card, paper.surface("soft"), { justifyContent: "center" }]}>
          <Compass bearing={bearing} />
        </View>

        <Text style={[styles.section, { color: colors.gold }]}>التنبيهات</Text>
        <View style={[styles.list, paper.surface("soft"), { paddingHorizontal: 14 }]}>
          <Row label="تفعيل التنبيهات" value={settings.alerts} onValue={(v) => update({ alerts: v })} />
          {settings.alerts && (
            <>
              {alertRows.map((r) => (
                <Row key={r.key} label={`صلاة ${r.label}`} value={settings.prayers[r.key]} onValue={(v) => update({ prayers: { ...settings.prayers, [r.key]: v } })} />
              ))}
              <Text style={[styles.small, { color: colors.textSecondary, marginTop: 8 }]}>تذكير قبل الصلاة</Text>
              <View style={styles.chips}>
                {([0, 5, 10, 15, 30] as const).map((m) => (
                  <Pressable
                    key={m}
                    onPress={() => update({ remindBefore: m })}
                    style={[styles.chip, { borderColor: settings.remindBefore === m ? colors.gold : colors.border, backgroundColor: settings.remindBefore === m ? colors.gold + "22" : "transparent" }]}
                  >
                    <Text style={{ color: settings.remindBefore === m ? colors.gold : colors.textSecondary, fontSize: 13 }}>{m === 0 ? "بدون" : `${m} د`}</Text>
                  </Pressable>
                ))}
              </View>
              <Row label="بدون صوت" value={settings.silent} onValue={(v) => update({ silent: v })} />
              <Row label="أذكار الصباح" value={settings.adhkarMorning} onValue={(v) => update({ adhkarMorning: v })} />
              <Row label="أذكار المساء" value={settings.adhkarEvening} onValue={(v) => update({ adhkarEvening: v })} />
              <Row label="الجمعة: سورة الكهف" value={settings.fridayKahf} onValue={(v) => update({ fridayKahf: v })} />
              <Row label="الأيام البيض (13 و14 و15)" value={settings.whiteDays} onValue={(v) => update({ whiteDays: v })} />
              <Row label="رمضان: الإمساك والإفطار" value={settings.ramadan} onValue={(v) => update({ ramadan: v })} />
              <Row label="المناسبات الإسلامية" value={settings.specialDays} onValue={(v) => update({ specialDays: v })} />
            </>
          )}
          <Text style={[styles.small, { color: colors.textSecondary, marginTop: 8 }]}>تصحيح التاريخ الهجري (رؤية الهلال)</Text>
          <View style={styles.chips}>
            {([-1, 0, 1] as const).map((o) => (
              <Pressable
                key={o}
                onPress={() => update({ hijriOffset: o })}
                style={[styles.chip, { borderColor: settings.hijriOffset === o ? colors.gold : colors.border, backgroundColor: settings.hijriOffset === o ? colors.gold + "22" : "transparent" }]}
              >
                <Text style={{ color: settings.hijriOffset === o ? colors.gold : colors.textSecondary, fontSize: 13 }}>{o === 0 ? "بدون" : o > 0 ? `+${o} يوم` : `${o} يوم`}</Text>
              </Pressable>
            ))}
          </View>
          {Platform.OS === "web" && (
            <Text style={[styles.small, { color: colors.textMuted, marginTop: 8 }]}>التنبيهات متاحة في تطبيق أندرويد فقط.</Text>
          )}
        </View>
        <Text style={[styles.small, { color: colors.textMuted, textAlign: "center", marginTop: 12 }]}>
          الحساب: الفجر والعشاء 18°، توقيت تونس (UTC+1). قد يختلف عن الروزنامة الرسمية بدقيقة.
        </Text>
      </ScrollView>

      <Modal visible={picker} transparent animationType="fade" onRequestClose={() => setPicker(false)}>
        <Pressable style={styles.backdrop} onPress={() => setPicker(false)}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.bgCard, borderColor: colors.border }]} onPress={() => {}}>
            <Text style={[styles.section, { color: colors.gold, marginTop: 0 }]}>اختر الولاية</Text>
            {Platform.OS !== "web" && (
              <Pressable onPress={locate} disabled={locating} style={[styles.locate, { borderColor: colors.gold }]}>
                <Ionicons name="locate" size={18} color={colors.gold} />
                <Text style={{ color: colors.gold, fontWeight: "600" }}>{locating ? "جارٍ التحديد..." : "تحديد موقعي"}</Text>
              </Pressable>
            )}
            <ScrollView style={{ maxHeight: 380 }}>
              {TUNISIA_CITIES.map((c) => {
                const on = settings.place.kind === "city" && settings.place.id === c.id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => { update({ place: { kind: "city", id: c.id } }); setPicker(false); }}
                    style={[styles.cityRow, { borderBottomColor: colors.border }]}
                  >
                    <Text style={{ color: on ? colors.gold : colors.textPrimary, fontSize: 16, fontWeight: on ? "700" : "400" }}>{c.name}</Text>
                    {on && <Ionicons name="checkmark" size={18} color={colors.gold} />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 14, paddingBottom: 60, gap: 12 },
  card: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 10 },
  place: { fontSize: 20, fontWeight: "700", textAlign: "auto" },
  small: { fontSize: 13, textAlign: "auto" },
  nextCard: { flexDirection: "column", borderWidth: 1, alignItems: "center", gap: 2 },
  nextName: { fontSize: 26, fontWeight: "700" },
  nextTime: { fontSize: 40, fontWeight: "700", letterSpacing: 1 },
  list: { borderRadius: 10, overflow: "hidden" },
  timeRow: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  timeLabel: { fontSize: 17, fontWeight: "600" },
  labelBox: { flexDirection: "row", alignItems: "center", gap: 10 },
  statRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  statTrack: { flex: 1, height: 8, borderRadius: 4, overflow: "hidden" },
  timeValue: { fontSize: 17, fontWeight: "600" },
  section: { fontSize: 15, fontWeight: "700", marginTop: 8, textAlign: "auto" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 8 },
  rowLabel: { fontSize: 15, textAlign: "auto" },
  chips: { flexDirection: "row", gap: 8, flexWrap: "wrap", marginVertical: 8 },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 6 },
  compassWrap: { alignItems: "center", gap: 8, paddingVertical: 8 },
  compass: { width: 140, height: 140, borderRadius: 70, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  north: { position: "absolute", top: 4, fontSize: 12 },
  needleBox: { width: 70, height: 70, alignItems: "center", justifyContent: "center" },
  backdrop: { flex: 1, backgroundColor: "#000A", justifyContent: "center", padding: 24 },
  sheet: { borderRadius: 12, borderWidth: 1, padding: 16, gap: 10 },
  locate: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: 10, paddingVertical: 10 },
  cityRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
});
