import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { GUIDES } from "@/constants/guides";

export default function GuidesScreen() {
  const { colors } = useSettings();
  const paper = useSurface();
  const [open, setOpen] = useState<string | null>(GUIDES[0].id);

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="دليل الطهارة والصلاة" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <ScrollView contentContainerStyle={styles.content}>
        {GUIDES.map((g) => {
          const expanded = open === g.id;
          return (
            <View key={g.id} style={[styles.card, paper.surface(expanded ? "strong" : "soft")]}>
              <Pressable onPress={() => setOpen(expanded ? null : g.id)} accessibilityRole="button" accessibilityState={{ expanded }} style={styles.row}>
                <Ionicons name={g.icon as keyof typeof Ionicons.glyphMap} size={22} color={colors.gold} />
                <Text style={[styles.title, { color: colors.textPrimary, flex: 1 }]}>{g.title}</Text>
                <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
              </Pressable>
              {expanded && (
                <>
                  <Text style={[styles.body, { color: colors.textSecondary }]}>{g.intro}</Text>
                  {g.steps.map((st, i) => (
                    <View key={i} style={styles.step}>
                      <View style={[styles.num, { borderColor: colors.gold }]}><Text style={{ color: colors.gold, fontSize: 12 }}>{i + 1}</Text></View>
                      <Text style={[styles.body, { color: colors.textPrimary, flex: 1 }]}>{st}</Text>
                    </View>
                  ))}
                  {g.notes?.map((n) => (
                    <Text key={n} style={[styles.note, { color: colors.textMuted, borderColor: colors.border }]}>• {n}</Text>
                  ))}
                </>
              )}
            </View>
          );
        })}
        <Text style={[styles.note, { color: colors.textMuted, borderWidth: 0 }]}>
          ملخص عام. للتفاصيل التي تختلف فيها المذاهب، راجع معلّمك أو كتب الفقه المعتمدة في بلدك.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 12, gap: 10, paddingBottom: 60 },
  card: { borderRadius: 12, padding: 14, gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { fontSize: 17, fontWeight: "700", textAlign: "auto" },
  body: { fontSize: 15, lineHeight: 25, textAlign: "auto" },
  step: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  num: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center", marginTop: 2 },
  note: { fontSize: 13, lineHeight: 21, textAlign: "auto", borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6 },
});
