import React, { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Linking, Platform, Pressable, Text, View } from "react-native";
import Constants from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { useSettings } from "@/contexts/SettingsContext";
import { RELEASE_PAGE, UPDATE_CHECK_KEY, checkForUpdate } from "@/utils/updateCheck";

export const APP_VERSION = Constants.expoConfig?.version ?? "0.0.0";

function offerUpdate(latest: string, apkUrl: string | null) {
  Alert.alert("تحديث متوفر", `الإصدار ${latest} متوفر (المثبّت ${APP_VERSION}). تحميله الآن؟`, [
    { text: "لاحقًا", style: "cancel" },
    { text: "تحميل", onPress: () => Linking.openURL(apkUrl ?? RELEASE_PAGE).catch(() => {}) },
  ]);
}

/** Checks the GitHub release once a day on Android, and offers the new APK. */
export function useDailyUpdateCheck() {
  useEffect(() => {
    if (Platform.OS !== "android") return;
    (async () => {
      try {
        const last = Number(await AsyncStorage.getItem(UPDATE_CHECK_KEY)) || 0;
        if (Date.now() - last < 24 * 3600 * 1000) return;
        await AsyncStorage.setItem(UPDATE_CHECK_KEY, String(Date.now()));
        const info = await checkForUpdate(APP_VERSION);
        if (info?.newer) offerUpdate(info.latest, info.apkUrl);
      } catch {}
    })();
  }, []);
}

/** Version line and a «check for updates» button, for the settings. */
export function UpdateSection() {
  const { colors } = useSettings();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const check = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const info = await checkForUpdate(APP_VERSION);
      if (!info) setMsg("تعذّر قراءة رقم الإصدار المنشور.");
      else if (info.newer) {
        setMsg(`الإصدار ${info.latest} متوفر.`);
        if (Platform.OS === "android") offerUpdate(info.latest, info.apkUrl);
      } else setMsg("لديك آخر إصدار.");
    } catch {
      setMsg("تعذّر الاتصال. تحقّق من الإنترنت.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: "auto" }}>الإصدار المثبّت: {APP_VERSION}</Text>
      <Pressable
        onPress={check}
        disabled={busy}
        accessibilityRole="button"
        style={{ flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: 10, paddingVertical: 12, borderColor: colors.gold + "40", backgroundColor: colors.gold + "18" }}
      >
        {busy ? <ActivityIndicator size="small" color={colors.gold} /> : <Ionicons name="cloud-done-outline" size={20} color={colors.gold} />}
        <Text style={{ color: colors.gold, fontSize: 15 }}>التحقق من وجود تحديث</Text>
      </Pressable>
      {msg && <Text style={{ color: colors.textMuted, fontSize: 13, textAlign: "center" }}>{msg}</Text>}
    </View>
  );
}
