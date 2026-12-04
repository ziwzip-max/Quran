import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { usePrayerSettings } from "@/utils/prayerSettings";
import { PRAYER_LABEL, formatCountdown, formatTime, nextPrayer, placeInfo } from "@/utils/prayerTimes";
import { formatHijri, hijriDate } from "@/utils/hijri";

/** Home card: next prayer, its time and the countdown. Opens the prayer times screen. */
export function NextPrayerCard() {
  const { colors } = useSettings();
  const paper = useSurface();
  const { settings } = usePrayerSettings();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);
  const place = placeInfo(settings.place);
  const next = nextPrayer(place.lat, place.lon, now);
  return (
    <Pressable
      onPress={() => router.push("/prayer")}
      accessibilityRole="button"
      accessibilityLabel="أوقات الصلاة"
      style={[styles.card, paper.surface("soft")]}
    >
      <Ionicons name="chevron-back" size={16} color={colors.textMuted} />
      <View style={styles.mid}>
        <Text style={[styles.title, { color: colors.gold }]}>
          {PRAYER_LABEL[next.key]} {formatTime(next.time)}
        </Text>
        <Text style={[styles.sub, { color: colors.textSecondary }]}>
          بعد {formatCountdown(next.time.getTime() - now.getTime())} • {place.name} • {formatHijri(hijriDate(now, settings.hijriOffset))}
        </Text>
      </View>
      <Ionicons name="time-outline" size={22} color={colors.gold} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 10, marginHorizontal: 16, marginBottom: 8 },
  mid: { flex: 1 },
  title: { fontSize: 17, fontWeight: "700", textAlign: "auto" },
  sub: { fontSize: 12, marginTop: 2, textAlign: "auto" },
});
