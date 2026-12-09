import {
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
  IBMPlexSansArabic_700Bold,
} from "@expo-google-fonts/ibm-plex-sans-arabic";
import { ArefRuqaa_400Regular, ArefRuqaa_700Bold } from "@expo-google-fonts/aref-ruqaa";
import { useFonts } from "expo-font";
import { NotoNaskhArabic_400Regular } from "@expo-google-fonts/noto-naskh-arabic";
import { ScheherazadeNew_400Regular } from "@expo-google-fonts/scheherazade-new";
import { Lateef_400Regular } from "@expo-google-fonts/lateef";
import { AmiriQuran_400Regular } from "@expo-google-fonts/amiri-quran";
import { Stack } from "expo-router";
import { LocaleDirContext } from "@react-navigation/native";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { AppState, I18nManager, Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { BookmarksProvider } from "@/contexts/BookmarksContext";
import { SettingsProvider, useSettings } from "@/contexts/SettingsContext";
import { MasteryProvider, useMastery } from "@/contexts/MasteryContext";
import { AudioProvider } from "@/contexts/AudioContext";
import { usePrayerSettings } from "@/utils/prayerSettings";
import { runAutoBackupIfDue } from "@/utils/dataManager";
import { refreshWidgets } from "@/utils/widgetRefresh";
import { reschedulePrayerAlerts } from "@/utils/prayerNotifications";
import { scheduleSmartNotification, countDueVerses } from "@/utils/notifications";
import { Onboarding } from "@/components/Onboarding";

SplashScreen.preventAutoHideAsync();

// Text alignment: never "right" or "left" for Arabic. On Android in a right-to-left layout "right" means the end (the left); "auto" starts the line on the right on both web and Android.
// The whole app is Arabic, so the whole layout runs right to left: rows start on the right,
// horizontal scrollers start from the right, text defaults to right-aligned.
if (Platform.OS === "web") {
  if (typeof document !== "undefined") {
    document.documentElement.lang = "ar";
    document.documentElement.dir = "rtl";
  }
} else {
  I18nManager.allowRTL(true);
  // Keep `left` / `right` styles literal; only row order and start / end follow the direction.
  I18nManager.swapLeftAndRightInRTL(false);
  // Takes effect from the next launch; the Android build also forces it at startup
  // (plugins/with-rtl.cjs), so it applies from the very first one.
  I18nManager.forceRTL(true);
}

function NotificationScheduler() {
  const { notifEnabled, notifHour, notifMinute } = useSettings();
  const { masteryMap } = useMastery();
  useEffect(() => {
    scheduleSmartNotification(notifEnabled, notifHour, notifMinute, countDueVerses(masteryMap));
  }, [notifEnabled, notifHour, notifMinute, masteryMap]);

  // Prayer alerts are planned a week ahead, so they are renewed on every launch and return to the app.
  const { settings: prayer, loaded } = usePrayerSettings();
  useEffect(() => {
    if (!loaded) return;
    reschedulePrayerAlerts(prayer).catch(() => {});
    refreshWidgets();
    runAutoBackupIfDue().catch(() => {});
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "active") reschedulePrayerAlerts(prayer).catch(() => {});
    });
    return () => sub.remove();
  }, [prayer, loaded]);
  return null;
}

function RootLayoutNav() {
  const { colors } = useSettings();
  return (
    <LocaleDirContext.Provider value="rtl">
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bgDark },
          headerTintColor: colors.textPrimary,
          headerBackButtonDisplayMode: "minimal",
          contentStyle: { backgroundColor: colors.bgDark },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="surah/[id]"
          options={{
            headerShown: true,
            headerTransparent: false,
            }}
        />
        <Stack.Screen name="review" options={{ headerShown: true }} />
        <Stack.Screen name="prayer" options={{ headerShown: false }} />
        <Stack.Screen name="progress" options={{ headerShown: false }} />
        <Stack.Screen name="notes" options={{ headerShown: false }} />
        <Stack.Screen name="khatma" options={{ headerShown: false }} />
        <Stack.Screen name="listen" options={{ headerShown: false }} />
        {["adhkar", "tasbih", "calendar", "themes", "plan", "drill", "playlists", "great-verses", "worship", "map", "sessions", "tajweed", "journeys", "offline", "recorder", "ruqya", "guides", "zakat", "profiles", "kids", "year", "recite-search", "group-khatma"].map((name) => (
          <Stack.Screen key={name} name={name} options={{ headerShown: false }} />
        ))}
      </Stack>
    </LocaleDirContext.Provider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    IBMPlexSansArabic_400Regular,
    IBMPlexSansArabic_500Medium,
    IBMPlexSansArabic_600SemiBold,
    IBMPlexSansArabic_700Bold,
    NotoNaskhArabic_400Regular,
    ScheherazadeNew_400Regular,
    Lateef_400Regular,
    ArefRuqaa_400Regular,
    ArefRuqaa_700Bold,
    AmiriQuran_400Regular,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <ErrorBoundary>
        <GestureHandlerRootView>
          <KeyboardProvider>
            <SettingsProvider>
              <BookmarksProvider>
                <MasteryProvider>
                  <AudioProvider>
                    <NotificationScheduler />
                    <RootLayoutNav />
                    <Onboarding />
                  </AudioProvider>
                </MasteryProvider>
              </BookmarksProvider>
            </SettingsProvider>
          </KeyboardProvider>
        </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
