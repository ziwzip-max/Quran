import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { useStored } from "@/utils/useStored";
import { DEFAULT_TASBIH, TASBIH_KEY, TASBIH_PHRASES, TASBIH_TARGETS, localDay, tasbihTap, type TasbihState } from "@/utils/worship";

export default function TasbihScreen() {
  const { colors } = useSettings();
  const paper = useSurface();
  const [state, setState] = useStored<TasbihState>(TASBIH_KEY, DEFAULT_TASBIH);
  const [vibrate, setVibrate] = useStored<boolean>(TASBIH_KEY + "_vibrate", true);
  const [flash, setFlash] = useState(false);

  const tap = () => {
    const { state: next, reachedTarget } = tasbihTap(state);
    setState(next);
    if (!vibrate) return;
    if (reachedTarget) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setFlash(true);
      setTimeout(() => setFlash(false), 600);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };

  const inRound = state.target > 0 ? state.count % state.target : state.count;
  const rounds = state.target > 0 ? Math.floor(state.count / state.target) : 0;
  const today = state.daily[localDay()] ?? 0;

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader
        title="السبحة"
        titleFont="IBMPlexSansArabic_400Regular"
        titleSize={18}
        right={
          <Pressable onPress={() => setState({ ...state, count: 0 })} hitSlop={10} accessibilityRole="button" accessibilityLabel="تصفير العدّاد">
            <Ionicons name="refresh-outline" size={22} color={colors.textSecondary} />
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {TASBIH_PHRASES.map((p) => (
            <Pressable
              key={p}
              onPress={() => setState({ ...state, phrase: p, count: 0 })}
              style={[styles.chip, { borderColor: state.phrase === p ? colors.gold : colors.border, backgroundColor: state.phrase === p ? colors.gold + "22" : "transparent" }]}
            >
              <Text style={{ color: state.phrase === p ? colors.gold : colors.textSecondary, fontSize: 15 }}>{p}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={[styles.phrase, { color: colors.textPrimary }]}>{state.phrase}</Text>

        <Pressable
          onPress={tap}
          accessibilityRole="button"
          accessibilityLabel={`سبّح، العدد ${state.count}`}
          style={({ pressed }) => [
            styles.bead,
            { borderColor: flash ? colors.success : colors.gold, backgroundColor: pressed ? colors.gold + "33" : colors.gold + "14" },
          ]}
        >
          <Text style={[styles.count, { color: flash ? colors.success : colors.gold }]}>{inRound}</Text>
          {state.target > 0 && <Text style={[styles.small, { color: colors.textMuted }]}>من {state.target}</Text>}
        </Pressable>

        <View style={styles.statsRow}>
          <View style={[styles.stat, paper.surface("soft")]}>
            <Text style={[styles.statNum, { color: colors.textPrimary }]}>{rounds}</Text>
            <Text style={[styles.small, { color: colors.textMuted }]}>دورات</Text>
          </View>
          <View style={[styles.stat, paper.surface("soft")]}>
            <Text style={[styles.statNum, { color: colors.textPrimary }]}>{state.count}</Text>
            <Text style={[styles.small, { color: colors.textMuted }]}>المجموع</Text>
          </View>
          <View style={[styles.stat, paper.surface("soft")]}>
            <Text style={[styles.statNum, { color: colors.textPrimary }]}>{today}</Text>
            <Text style={[styles.small, { color: colors.textMuted }]}>اليوم</Text>
          </View>
        </View>

        <Text style={[styles.section, { color: colors.gold }]}>الهدف</Text>
        <View style={styles.chipsWrap}>
          {[...TASBIH_TARGETS, 0].map((t) => (
            <Pressable
              key={t}
              onPress={() => setState({ ...state, target: t })}
              style={[styles.chip, { borderColor: state.target === t ? colors.gold : colors.border, backgroundColor: state.target === t ? colors.gold + "22" : "transparent" }]}
            >
              <Text style={{ color: state.target === t ? colors.gold : colors.textSecondary }}>{t === 0 ? "بلا حدّ" : t}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.row}>
          <Text style={{ color: colors.textPrimary, fontSize: 15 }}>الاهتزاز عند كل تسبيحة وعند بلوغ الهدف</Text>
          <Switch value={vibrate} onValueChange={setVibrate} trackColor={{ true: colors.gold + "88", false: colors.border }} thumbColor={vibrate ? colors.gold : colors.textMuted} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 14, gap: 14, alignItems: "stretch", paddingBottom: 60 },
  chips: { gap: 8, paddingVertical: 4 },
  chipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 7 },
  phrase: { fontSize: 26, textAlign: "center", fontFamily: "NotoNaskhArabic_400Regular", lineHeight: 48 },
  bead: { alignSelf: "center", width: 220, height: 220, borderRadius: 110, borderWidth: 4, alignItems: "center", justifyContent: "center" },
  count: { fontSize: 64, fontWeight: "700" },
  small: { fontSize: 12 },
  statsRow: { flexDirection: "row", gap: 8 },
  stat: { flex: 1, borderRadius: 10, padding: 10, alignItems: "center" },
  statNum: { fontSize: 22, fontWeight: "700" },
  section: { fontSize: 15, fontWeight: "700", textAlign: "auto" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
});
