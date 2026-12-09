import React from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSettings } from "@/contexts/SettingsContext";
import { DEFAULT_HOME_LAYOUT, HOME_SECTIONS, moveTile, orderTiles, type HomeLayout } from "@/utils/homeLayout";

type T = { id: string; label: string; icon: keyof typeof Ionicons.glyphMap };

/** Sheet to choose which home sections and tiles show, and the tiles' order. */
export function HomeCustomize({ visible, onClose, layout, setLayout, tiles }: {
  visible: boolean; onClose: () => void; layout: HomeLayout; setLayout: (l: HomeLayout) => void; tiles: T[];
}) {
  const { colors } = useSettings();
  const all = orderTiles(tiles, layout, true);
  const ids = all.map((t) => t.id);
  const toggle = <K extends "hiddenSections" | "hiddenTiles">(key: K, id: HomeLayout[K][number]) => {
    const list = layout[key] as string[];
    setLayout({ ...layout, [key]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] });
  };
  const sw = (on: boolean, onChange: () => void, label: string) => (
    <Switch value={on} onValueChange={onChange} accessibilityLabel={label}
      trackColor={{ false: colors.bgDark, true: colors.gold + "80" }} thumbColor={on ? colors.gold : colors.textMuted} />
  );
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: colors.bgCard, borderColor: colors.border }]} onPress={() => {}}>
          <View style={styles.row}>
            <Text style={[styles.title, { color: colors.textPrimary, flex: 1 }]}>تخصيص الصفحة الرئيسية</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="إغلاق"><Ionicons name="close" size={22} color={colors.textMuted} /></Pressable>
          </View>
          <ScrollView contentContainerStyle={{ gap: 4 }}>
            <Text style={[styles.h, { color: colors.gold }]}>الأقسام</Text>
            {HOME_SECTIONS.map((s) => (
              <View key={s.id} style={[styles.row, styles.item, { borderColor: colors.border }]}>
                <Text style={[styles.label, { color: colors.textPrimary }]}>{s.label}</Text>
                {sw(!layout.hiddenSections.includes(s.id), () => toggle("hiddenSections", s.id), s.label)}
              </View>
            ))}
            <Text style={[styles.h, { color: colors.gold }]}>البطاقات وترتيبها</Text>
            {all.map((t, i) => (
              <View key={t.id} style={[styles.row, styles.item, { borderColor: colors.border }]}>
                <Ionicons name={t.icon} size={18} color={colors.gold} />
                <Text style={[styles.label, { color: colors.textPrimary }]}>{t.label}</Text>
                <Pressable disabled={i === 0} onPress={() => setLayout({ ...layout, tileOrder: moveTile(ids, t.id, -1) })} accessibilityRole="button" accessibilityLabel={`تقديم ${t.label}`} hitSlop={6}>
                  <Ionicons name="arrow-up" size={18} color={i === 0 ? colors.border : colors.textSecondary} />
                </Pressable>
                <Pressable disabled={i === all.length - 1} onPress={() => setLayout({ ...layout, tileOrder: moveTile(ids, t.id, 1) })} accessibilityRole="button" accessibilityLabel={`تأخير ${t.label}`} hitSlop={6}>
                  <Ionicons name="arrow-down" size={18} color={i === all.length - 1 ? colors.border : colors.textSecondary} />
                </Pressable>
                <View style={styles.swGap} />
                {sw(!layout.hiddenTiles.includes(t.id), () => toggle("hiddenTiles", t.id), t.label)}
              </View>
            ))}
            <Pressable onPress={() => setLayout(DEFAULT_HOME_LAYOUT)} accessibilityRole="button" style={[styles.reset, { borderColor: colors.border }]}>
              <Text style={{ color: colors.textSecondary }}>استعادة الترتيب الأصلي</Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "#0008", justifyContent: "flex-end" },
  sheet: { maxHeight: "85%", borderTopLeftRadius: 18, borderTopRightRadius: 18, borderWidth: 1, padding: 16, gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  item: { borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 8 },
  title: { fontSize: 17, fontWeight: "700", textAlign: "auto" },
  h: { fontSize: 13, fontWeight: "700", marginTop: 8, textAlign: "auto" },
  label: { flex: 1, fontSize: 15, textAlign: "auto" },
  swGap: { width: 18 },
  reset: { borderWidth: 1, borderRadius: 10, paddingVertical: 10, alignItems: "center", marginTop: 10 },
});
