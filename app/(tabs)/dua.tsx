import React, { useState, useCallback, useMemo } from "react";
import {
  View, Text, FlatList, Pressable, TextInput, Modal,
  ScrollView, Alert, Platform, StyleSheet, KeyboardAvoidingView, Clipboard,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { useSurface } from "@/utils/useSurface";
import { useTopPadding } from "@/utils/layout";
import { useSettings } from "@/contexts/SettingsContext";
import { Shortcuts } from "@/components/Shortcuts";
import { useAudio } from "@/contexts/AudioContext";
import { normalizeQuery, normalizeText } from "@/utils/arabicSearch";
import { BUILT_IN_DUAS, DUA_CATEGORIES, Dua, DuaCategory, duaQuranRef } from "@/constants/duaaData";

type Origin = "all" | "quran" | "sunnah";
const ORIGINS: { key: Origin; label: string }[] = [
  { key: "all", label: "الكل" },
  { key: "quran", label: "من القرآن" },
  { key: "sunnah", label: "من السنة" },
];

const CUSTOM_DUAS_KEY = "al_hifz_dua_custom";
const FAVORITES_KEY = "al_hifz_dua_favorites";

function DuaCard({
  dua, colors, arabicFont, onDelete, isCustom, isFavorite, onToggleFavorite,
}: {
  dua: Dua;
  colors: ReturnType<typeof useSettings>["colors"];
  arabicFont: string | undefined;
  onDelete?: () => void;
  isCustom: boolean;
  isFavorite: boolean;
  onToggleFavorite: () => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const { playRange } = useAudio();
  const ref = duaQuranRef(dua);
  const tone = ref ? colors.gold : colors.textSecondary;

  const copyToClipboard = useCallback(() => {
    Clipboard.setString(dua.arabic);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert("", "تم نسخ الدعاء");
  }, [dua.arabic]);

  return (
    <Pressable
      onPress={() => setExpanded((e) => !e)}
      onLongPress={copyToClipboard}
      style={[styles.card, { backgroundColor: colors.bgCard, borderColor: colors.border }]}
    >
      <View style={styles.cardHeader}>
        <View style={styles.cardHeaderLeft}>
          <Pressable onPress={() => { onToggleFavorite(); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }} hitSlop={10}>
            <Ionicons name={isFavorite ? "star" : "star-outline"} size={20} color={isFavorite ? colors.gold : colors.textMuted} />
          </Pressable>
          {isCustom && onDelete && (
            <Pressable onPress={onDelete} hitSlop={10}>
              <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
            </Pressable>
          )}
          {dua.source ? (
            <View style={[styles.sourceBadge, { backgroundColor: tone + "14", borderColor: tone + "55" }]}>
              <Ionicons name={ref ? "book-outline" : "chatbubble-ellipses-outline"} size={11} color={tone} />
              <Text style={[styles.sourceText, { color: tone }]}>{ref ? dua.source.replace(/^سورة\s*/u, "") : `سنة · ${dua.source}`}</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.cardHeaderRight}>
          {isCustom && (
            <View style={[styles.customBadge, { backgroundColor: colors.gold + "25", borderColor: colors.gold + "60" }]}>
              <Text style={[styles.customBadgeText, { color: colors.gold }]}>مضاف</Text>
            </View>
          )}
          <Text style={[styles.cardTitle, { color: colors.gold }]}>{dua.title}</Text>
        </View>
      </View>

      <Text
        style={[
          styles.cardArabic,
          { color: colors.textPrimary },
          arabicFont ? { fontFamily: arabicFont } : {},
        ]}
        numberOfLines={expanded ? undefined : 2}
      >
        {dua.arabic}
      </Text>

      {!expanded && (
        <Text style={[styles.expandHint, { color: colors.textMuted }]}>اضغط لعرض الكامل</Text>
      )}

      <View style={styles.cardFooter}>
        {ref ? (
          <View style={styles.quranActions}>
            <Pressable
              onPress={() => router.push({ pathname: "/surah/[id]", params: { id: String(ref.surah), verse: String(ref.from) } })}
              accessibilityRole="button"
              style={[styles.smallBtn, { borderColor: colors.border }]}
            >
              <Text style={[styles.smallBtnText, { color: colors.gold }]}>في السورة</Text>
            </Pressable>
            <Pressable
              onPress={() => { playRange(ref.surah, ref.from, ref.to, 1, 0).catch(() => {}); }}
              accessibilityRole="button"
              accessibilityLabel="استماع"
              style={[styles.smallBtn, { borderColor: colors.border }]}
            >
              <Ionicons name="play-outline" size={15} color={colors.gold} />
            </Pressable>
          </View>
        ) : (
          <Text style={[styles.copyHint, { color: colors.textMuted }]}>اضغط مطولاً للنسخ</Text>
        )}
        <View style={[styles.categoryBadge, { backgroundColor: colors.bgSurface }]}>
          <Text style={[styles.categoryBadgeText, { color: colors.textMuted }]}>{dua.category}</Text>
        </View>
      </View>
    </Pressable>
  );
}

function AddDuaModal({
  visible, onClose, onSave, colors, arabicFont,
}: {
  visible: boolean;
  onClose: () => void;
  onSave: (dua: Dua) => void;
  colors: ReturnType<typeof useSettings>["colors"];
  arabicFont: string | undefined;
}) {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState("");
  const [arabic, setArabic] = useState("");
  const [source, setSource] = useState("");
  const [category, setCategory] = useState<DuaCategory>("الكرب");

  const reset = () => {
    setTitle("");
    setArabic("");
    setSource("");
    setCategory("الكرب");
  };

  const handleSave = () => {
    if (!title.trim() || !arabic.trim()) {
      Alert.alert("", "يرجى إدخال الاسم والنص");
      return;
    }
    const newDua: Dua = {
      id: `custom_${Date.now()}`,
      title: title.trim(),
      arabic: arabic.trim(),
      source: source.trim() || undefined,
      category,
    };
    onSave(newDua);
    reset();
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.modalContainer, { backgroundColor: colors.bgDark }]}
      >
        <View style={[styles.modalHeader, { borderBottomColor: colors.border, paddingTop: insets.top + 16 }]}>
          <Pressable onPress={() => { reset(); onClose(); }} hitSlop={10}>
            <Ionicons name="close" size={24} color={colors.textSecondary} />
          </Pressable>
          <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>إضافة دعاء</Text>
          <Pressable
            onPress={handleSave}
            style={[styles.saveBtn, { backgroundColor: colors.gold }]}
          >
            <Text style={[styles.saveBtnText, { color: colors.bgDark }]}>حفظ</Text>
          </Pressable>
        </View>

        <ScrollView
          style={styles.modalScroll}
          contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.inputGroup, { backgroundColor: colors.bgCard, borderColor: colors.border }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>الاسم *</Text>
            <TextInput
              style={[styles.textInput, { color: colors.textPrimary }]}
              placeholder="اسم الدعاء"
              placeholderTextColor={colors.textMuted}
              value={title}
              onChangeText={setTitle}
              textAlign="right"
            />
          </View>

          <View style={[styles.inputGroup, { backgroundColor: colors.bgCard, borderColor: colors.border }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>النص *</Text>
            <TextInput
              style={[
                styles.textInput,
                styles.textInputMulti,
                { color: colors.textPrimary },
                arabicFont ? { fontFamily: arabicFont } : {},
              ]}
              placeholder="النص بالعربية"
              placeholderTextColor={colors.textMuted}
              value={arabic}
              onChangeText={setArabic}
              multiline
              textAlign="right"
              textAlignVertical="top"
            />
          </View>

          <View style={[styles.inputGroup, { backgroundColor: colors.bgCard, borderColor: colors.border }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>المصدر (اختياري)</Text>
            <TextInput
              style={[styles.textInput, { color: colors.textPrimary }]}
              placeholder="مثال: صحيح البخاري"
              placeholderTextColor={colors.textMuted}
              value={source}
              onChangeText={setSource}
              textAlign="right"
            />
          </View>

          <View>
            <Text style={[styles.inputLabel, { color: colors.textMuted, marginBottom: 10 }]}>الفئة</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexDirection: "row", gap: 8 }}>
              {DUA_CATEGORIES.map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => setCategory(cat)}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: category === cat ? colors.gold : colors.bgCard,
                      borderColor: category === cat ? colors.gold : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.catChipText, { color: category === cat ? colors.bgDark : colors.textSecondary }]}>
                    {cat}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function DuaScreen() {
  const insets = useSafeAreaInsets();
  const { colors, arabicFontFamily } = useSettings();
  const [customDuas, setCustomDuas] = useState<Dua[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [selectedCategory, setSelectedCategory] = useState<DuaCategory | "الكل">("الكل");
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [origin, setOrigin] = useState<Origin>("all");
  const [query, setQuery] = useState("");
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);

  const topPadding = useTopPadding();
  const paper = useSurface();

  useFocusEffect(useCallback(() => {
    AsyncStorage.getItem(CUSTOM_DUAS_KEY).then((stored) => {
      if (stored) setCustomDuas(JSON.parse(stored));
    });
    AsyncStorage.getItem(FAVORITES_KEY).then((stored) => {
      if (stored) {
        try { setFavoriteIds(new Set(JSON.parse(stored))); } catch {}
      }
    });
  }, []));

  const toggleFavorite = useCallback(async (id: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify([...next]));
      return next;
    });
  }, []);

  const handleSaveCustomDua = useCallback(async (dua: Dua) => {
    const updated = [dua, ...customDuas];
    setCustomDuas(updated);
    await AsyncStorage.setItem(CUSTOM_DUAS_KEY, JSON.stringify(updated));
  }, [customDuas]);

  const handleDeleteCustomDua = useCallback(async (id: string) => {
    const updated = customDuas.filter((d) => d.id !== id);
    setCustomDuas(updated);
    await AsyncStorage.setItem(CUSTOM_DUAS_KEY, JSON.stringify(updated));
  }, [customDuas]);

  const allDuas = useMemo(() => [...customDuas, ...BUILT_IN_DUAS], [customDuas]);

  const filtered = useMemo(() => {
    let list = allDuas;
    if (origin !== "all") list = list.filter((d) => (duaQuranRef(d) !== null) === (origin === "quran"));
    if (selectedCategory !== "الكل") list = list.filter((d) => d.category === selectedCategory);
    if (showFavoritesOnly) list = list.filter((d) => favoriteIds.has(d.id));
    const q = normalizeQuery(query);
    if (q) {
      list = list.filter((d) => {
        const [a, b] = normalizeText(`${d.title} ${d.category} ${d.arabic}`);
        return a.includes(q) || b.includes(q);
      });
    }
    return list;
  }, [allDuas, origin, selectedCategory, showFavoritesOnly, favoriteIds, query]);

  const quranCount = useMemo(() => allDuas.filter((d) => duaQuranRef(d) !== null).length, [allDuas]);
  const originCount: Record<Origin, number> = { all: allDuas.length, quran: quranCount, sunnah: allDuas.length - quranCount };

  const countByCat = useMemo(() => {
    const map: Record<string, number> = { "الكل": allDuas.length };
    for (const cat of DUA_CATEGORIES) {
      map[cat] = allDuas.filter((d) => d.category === cat).length;
    }
    return map;
  }, [allDuas]);

  return (
    <View style={[styles.container, { backgroundColor: colors.bgDark, paddingTop: topPadding }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => setAddModalVisible(true)}
          style={[styles.addBtn, { backgroundColor: colors.gold + "20", borderColor: colors.gold + "60" }]}
          hitSlop={8}
        >
          <Ionicons name="add" size={22} color={colors.gold} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>الأدعية</Text>
      </View>
      <Shortcuts
        items={[
          ["/worship", "العبادات", "sunny-outline"],
          ["/adhkar", "الأذكار", "book-outline"],
          ["/tasbih", "السبحة", "ellipse-outline"],
          ["/calendar", "التقويم الهجري", "calendar-number-outline"],
        ]}
      />

      <View style={[styles.searchBox, paper.surface("strong")]}>
        <Ionicons name="search" size={16} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="ابحث: كرب، والدين، سفر…"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="بحث في الأدعية"
          style={[styles.searchInput, { color: colors.textPrimary }]}
          textAlign="right"
          autoCorrect={false}
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery("")} hitSlop={8} accessibilityLabel="مسح">
            <Ionicons name="close-circle" size={16} color={colors.textMuted} />
          </Pressable>
        )}
      </View>

      <View style={styles.favFilterRow}>
        <View style={[styles.segment, { backgroundColor: colors.border + "66" }]} accessibilityRole="tablist">
          {ORIGINS.map((o) => {
            const on = origin === o.key;
            return (
              <Pressable
                key={o.key}
                onPress={() => { setOrigin(o.key); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[styles.segBtn, on && { backgroundColor: colors.bgCard }]}
              >
                <Text style={[styles.favFilterText, { color: on ? colors.gold : colors.textMuted }]} numberOfLines={1}>
                  {o.label}{o.key === "all" ? "" : ` · ${originCount[o.key]}`}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          onPress={() => { setShowFavoritesOnly((v) => !v); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
          accessibilityRole="button"
          accessibilityState={{ selected: showFavoritesOnly }}
          accessibilityLabel="المفضلة"
          style={[styles.favBtn, { backgroundColor: showFavoritesOnly ? colors.gold + "20" : "transparent", borderColor: showFavoritesOnly ? colors.gold : colors.border }]}
        >
          <Ionicons name={showFavoritesOnly ? "star" : "star-outline"} size={18} color={showFavoritesOnly ? colors.gold : colors.textMuted} />
        </Pressable>
      </View>

      <Pressable
        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setCategoryModalVisible(true); }}
        style={[styles.categoryDropdown, paper.surface("soft")]}
      >
        <View style={styles.categoryDropdownLeft}>
          <View style={[styles.categoryDot, { backgroundColor: colors.gold }]} />
          <Text style={[styles.categoryDropdownText, { color: colors.textPrimary }]}>{selectedCategory}</Text>
          <Text style={[styles.categoryDropdownCount, { color: colors.textMuted }]}>({filtered.length})</Text>
        </View>
        <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
      </Pressable>

      <Modal
        visible={categoryModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setCategoryModalVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setCategoryModalVisible(false)}>
          <View style={[styles.categoryPickerSheet, paper.surface("strong")]}>
            <View style={[styles.categoryPickerHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.categoryPickerTitle, { color: colors.textPrimary }]}>اختر الفئة</Text>
              <Pressable onPress={() => setCategoryModalVisible(false)} hitSlop={10}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.categoryPickerList}>
              {(["الكل", ...DUA_CATEGORIES] as (DuaCategory | "الكل")[]).map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => { setSelectedCategory(cat); setCategoryModalVisible(false); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                  style={[
                    styles.categoryPickerRow,
                    { borderBottomColor: colors.border },
                    selectedCategory === cat && { backgroundColor: colors.gold + "15" },
                  ]}
                >
                  <Text style={[styles.categoryPickerCount, { color: colors.textMuted }]}>{countByCat[cat] ?? 0}</Text>
                  <Text style={[styles.categoryPickerLabel, { color: selectedCategory === cat ? colors.gold : colors.textPrimary }]}>{cat}</Text>
                  {selectedCategory === cat && <Ionicons name="checkmark" size={16} color={colors.gold} />}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>

      <FlatList
        data={filtered}
        keyExtractor={(d) => d.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 100 },
        ]}
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item }) => (
          <DuaCard
            dua={item}
            colors={colors}
            arabicFont={arabicFontFamily}
            isCustom={item.id.startsWith("custom_")}
            onDelete={item.id.startsWith("custom_") ? () => handleDeleteCustomDua(item.id) : undefined}
            isFavorite={favoriteIds.has(item.id)}
            onToggleFavorite={() => toggleFavorite(item.id)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name={showFavoritesOnly ? "star-outline" : "hand-left-outline"} size={40} color={colors.textMuted} />
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              {showFavoritesOnly ? "لم تضف أدعية مفضلة بعد\nاضغط على ★ لإضافة دعاء للمفضلة" : "لا توجد أدعية في هذه الفئة"}
            </Text>
          </View>
        }
      />

      <AddDuaModal
        visible={addModalVisible}
        onClose={() => setAddModalVisible(false)}
        onSave={handleSaveCustomDua}
        colors={colors}
        arabicFont={arabicFontFamily}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontFamily: "IBMPlexSansArabic_700Bold",
    fontSize: 22,
    textAlign: "center",
  },
  addBtn: {
    position: "absolute",
    left: 16,
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  favFilterRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 10,
    alignItems: "stretch",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 14,
    marginTop: 8,
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  searchInput: {
    flex: 1,
    fontFamily: "IBMPlexSansArabic_400Regular",
    fontSize: 14,
    paddingVertical: 8,
  },
  segment: { flex: 1, flexDirection: "row", borderRadius: 12, padding: 4, gap: 4 },
  segBtn: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 9, minHeight: 36, paddingHorizontal: 2 },
  favBtn: { width: 44, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  quranActions: { flexDirection: "row", gap: 6 },
  smallBtn: { minHeight: 34, minWidth: 34, paddingHorizontal: 10, borderRadius: 9, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  smallBtnText: { fontFamily: "IBMPlexSansArabic_400Regular", fontSize: 12 },
  favFilterText: {
    fontFamily: "IBMPlexSansArabic_600SemiBold",
    fontSize: 13,
  },
  categoryDropdown: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: 14,
    marginVertical: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  categoryDropdownLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  categoryDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  categoryDropdownText: {
    fontFamily: "IBMPlexSansArabic_600SemiBold",
    fontSize: 14,
  },
  categoryDropdownCount: {
    fontFamily: "IBMPlexSansArabic_400Regular",
    fontSize: 13,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  categoryPickerSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    maxHeight: "70%",
  },
  categoryPickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  categoryPickerTitle: {
    fontFamily: "IBMPlexSansArabic_700Bold",
    fontSize: 16,
  },
  categoryPickerList: {
    paddingBottom: 34,
  },
  categoryPickerRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "flex-end",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  categoryPickerLabel: {
    fontFamily: "IBMPlexSansArabic_500Medium",
    fontSize: 15,
    flex: 1,
    textAlign: "auto",
  },
  categoryPickerCount: {
    fontFamily: "IBMPlexSansArabic_400Regular",
    fontSize: 13,
    minWidth: 30,
    textAlign: "left",
  },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  catChipText: {
    fontFamily: "IBMPlexSansArabic_600SemiBold",
    fontSize: 13,
  },
  listContent: {
    padding: 14,
  },
  card: {
    borderRadius: 6,
    padding: 16,
    borderWidth: 1,
    gap: 12,
  },
  cardHeader: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  cardHeaderRight: {
    flex: 1,
    alignItems: "flex-start",
    gap: 6,
  },
  cardHeaderLeft: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    flexShrink: 1,
    justifyContent: "flex-end",
  },
  cardTitle: {
    fontFamily: "IBMPlexSansArabic_700Bold",
    fontSize: 16,
    textAlign: "auto",
  },
  customBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  customBadgeText: {
    fontFamily: "IBMPlexSansArabic_600SemiBold",
    fontSize: 11,
  },
  sourceBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  sourceText: {
    fontFamily: "IBMPlexSansArabic_400Regular",
    fontSize: 11,
  },
  cardArabic: {
    fontSize: 20,
    lineHeight: 38,
    textAlign: "auto",
  },
  expandHint: {
    fontFamily: "IBMPlexSansArabic_400Regular",
    fontSize: 12,
    textAlign: "auto",
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  categoryBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  categoryBadgeText: {
    fontFamily: "IBMPlexSansArabic_500Medium",
    fontSize: 12,
  },
  copyHint: {
    fontFamily: "IBMPlexSansArabic_400Regular",
    fontSize: 11,
  },
  emptyState: {
    alignItems: "center",
    paddingTop: 60,
    gap: 12,
  },
  emptyText: {
    fontFamily: "IBMPlexSansArabic_500Medium",
    fontSize: 15,
    textAlign: "center",
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitle: {
    fontFamily: "IBMPlexSansArabic_700Bold",
    fontSize: 18,
  },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  saveBtnText: {
    fontFamily: "IBMPlexSansArabic_700Bold",
    fontSize: 14,
  },
  modalScroll: {
    flex: 1,
  },
  inputGroup: {
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    gap: 8,
  },
  inputLabel: {
    fontFamily: "IBMPlexSansArabic_500Medium",
    fontSize: 12,
    textAlign: "auto",
  },
  textInput: {
    fontFamily: "IBMPlexSansArabic_400Regular",
    fontSize: 16,
    textAlign: "auto",
    minHeight: 36,
  },
  textInputMulti: {
    minHeight: 120,
    lineHeight: 32,
    fontSize: 18,
  },
});
