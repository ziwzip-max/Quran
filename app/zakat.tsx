import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSettings } from "@/contexts/SettingsContext";
import { useSurface } from "@/utils/useSurface";
import { useStored } from "@/utils/useStored";
import { EMPTY_ZAKAT, GOLD_NISAB_G, SILVER_NISAB_G, ZAKAT_KEY, computeZakat, parseAmount, type ZakatInput } from "@/utils/zakat";

const fmt = (x: number) => x.toLocaleString("en-US", { maximumFractionDigits: 3 });

type NumKey = Exclude<keyof ZakatInput, "basis">;
const FIELDS: { key: NumKey; label: string; hint?: string }[] = [
  { key: "cash", label: "النقود والأرصدة", hint: "نقدًا وفي الحسابات" },
  { key: "goldGrams", label: "الذهب (غرام)", hint: "المدّخر للاستثمار؛ وفي الحليّ المستعمل خلاف" },
  { key: "goldPrice", label: "سعر غرام الذهب اليوم" },
  { key: "silverGrams", label: "الفضة (غرام)" },
  { key: "silverPrice", label: "سعر غرام الفضة اليوم" },
  { key: "trade", label: "عروض التجارة", hint: "قيمة البضاعة المعدّة للبيع" },
  { key: "receivables", label: "ديون مرجوّة لك" },
  { key: "debts", label: "ديون عليك حالّة", hint: "تُطرح من المجموع" },
];

export default function ZakatScreen() {
  const { colors } = useSettings();
  const paper = useSurface();
  const [z, setZ] = useStored<ZakatInput>(ZAKAT_KEY, EMPTY_ZAKAT);
  const r = computeZakat(z);

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgDark }]}>
      <ScreenHeader title="حاسبة الزكاة" titleFont="IBMPlexSansArabic_400Regular" titleSize={18} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={[styles.result, paper.surface("strong"), { borderColor: r.due ? colors.gold : colors.border }]}>
          <Text style={[styles.small, { color: colors.textSecondary }]}>الزكاة الواجبة (2.5%)</Text>
          <Text style={[styles.big, { color: r.due ? colors.gold : colors.textMuted }]}>{fmt(r.zakat)}</Text>
          <Text style={[styles.small, { color: colors.textSecondary }]}>
            الصافي {fmt(r.net)} · النصاب {r.nisab ? fmt(r.nisab) : "أدخل السعر"}
          </Text>
          <Text style={[styles.small, { color: r.due ? colors.success : colors.textMuted }]}>
            {!r.nisab ? "أدخل سعر الغرام لحساب النصاب" : r.due ? "بلغ مالك النصاب" : "لم يبلغ مالك النصاب، فلا زكاة فيه"}
          </Text>
        </View>

        <View style={styles.basis}>
          {([["gold", `نصاب الذهب ${GOLD_NISAB_G} غ`], ["silver", `نصاب الفضة ${SILVER_NISAB_G} غ`]] as const).map(([k, label]) => (
            <Pressable key={k} onPress={() => setZ({ ...z, basis: k })} accessibilityRole="radio" accessibilityState={{ selected: z.basis === k }}
              style={[styles.chip, { borderColor: z.basis === k ? colors.gold : colors.border, backgroundColor: z.basis === k ? colors.gold + "22" : "transparent" }]}>
              <Text style={{ color: z.basis === k ? colors.gold : colors.textSecondary, fontSize: 13 }}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {FIELDS.map((f) => (
          <View key={f.key} style={[styles.field, paper.surface("soft")]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>{f.label}</Text>
              {f.hint && <Text style={[styles.small, { color: colors.textMuted }]}>{f.hint}</Text>}
            </View>
            <TextInput
              defaultValue={z[f.key] ? String(z[f.key]) : ""}
              onChangeText={(t) => setZ({ ...z, [f.key]: parseAmount(t) })}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={f.label}
              style={[styles.input, { color: colors.textPrimary, borderColor: colors.border }]}
            />
          </View>
        ))}

        <Pressable onPress={() => setZ({ ...EMPTY_ZAKAT, goldPrice: z.goldPrice, silverPrice: z.silverPrice, basis: z.basis })} accessibilityRole="button" style={[styles.reset, { borderColor: colors.border }]}>
          <Text style={{ color: colors.textSecondary }}>مسح المبالغ</Text>
        </Pressable>
        <Text style={[styles.small, { color: colors.textMuted }]}>
          تجب الزكاة إذا بلغ المال النصاب وحال عليه الحول (سنة هجرية). الحساب تقريبي؛ وفي المسائل الخاصة (الحليّ، الديون المؤجلة، الأسهم) يُستشار أهل العلم.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 12, gap: 10, paddingBottom: 80 },
  result: { borderRadius: 14, borderWidth: 1, padding: 16, alignItems: "center", gap: 4 },
  big: { fontSize: 34, fontWeight: "700" },
  basis: { flexDirection: "row", gap: 8 },
  chip: { flex: 1, borderWidth: 1, borderRadius: 999, paddingVertical: 8, alignItems: "center" },
  field: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 12, padding: 12 },
  label: { fontSize: 15, fontWeight: "700", textAlign: "auto" },
  small: { fontSize: 12, lineHeight: 19, textAlign: "auto" },
  input: { width: 120, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 16, textAlign: "left" },
  reset: { borderWidth: 1, borderRadius: 10, paddingVertical: 10, alignItems: "center" },
});
