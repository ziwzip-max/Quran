import React from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { router, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";

export type Shortcut = readonly [Href, string, keyof typeof Ionicons.glyphMap];

/** A row of rounded shortcut buttons to secondary screens; scrolls sideways when they don't fit. */
export function Shortcuts({ items, wrap = false }: { items: readonly Shortcut[]; wrap?: boolean }) {
  const { colors } = useSettings();
  const paper = useSurface();
  const buttons = items.map(([path, label, icon]) => (
    <Pressable key={String(path)} onPress={() => router.push(path)} accessibilityRole="button" accessibilityLabel={label} style={[styles.shortcut, paper.surface("soft")]}>
      <Ionicons name={icon} size={16} color={colors.gold} />
      <Text style={{ color: colors.textPrimary, fontSize: 13 }}>{label}</Text>
    </Pressable>
  ));
  if (wrap) return <>{buttons}</>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroller} contentContainerStyle={styles.row}>
      {buttons}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroller: { flexGrow: 0, flexShrink: 0, minHeight: 46 },
  row: { gap: 8, paddingHorizontal: 16, paddingVertical: 6, alignItems: "center" },
  shortcut: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 },
});
