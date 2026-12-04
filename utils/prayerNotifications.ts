import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { planAlerts, PREFIX } from "@/utils/prayerPlan";
import type { PrayerSettings } from "@/utils/prayerSettings";

const CHANNEL = "prayer";
const CHANNEL_SILENT = "prayer-silent";

async function cancelPrayerAlerts() {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    all.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

/** Replaces every scheduled prayer alert with the plan for the next days. Call on start and on change. */
export async function reschedulePrayerAlerts(s: PrayerSettings): Promise<void> {
  if (Platform.OS === "web") return;
  await cancelPrayerAlerts();
  const wantsAny =
    s.alerts && (Object.values(s.prayers).some(Boolean) || s.adhkarMorning || s.adhkarEvening || s.fridayKahf || s.whiteDays || s.ramadan || s.specialDays);
  if (!wantsAny) return;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: "أوقات الصلاة",
      importance: Notifications.AndroidImportance.HIGH,
      sound: "default",
      vibrationPattern: [0, 250, 250, 250],
    });
    await Notifications.setNotificationChannelAsync(CHANNEL_SILENT, {
      name: "أوقات الصلاة (صامت)",
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: null,
    });
  }
  const perms = await Notifications.getPermissionsAsync();
  if (perms.status !== "granted") {
    const asked = await Notifications.requestPermissionsAsync();
    if (asked.status !== "granted") return;
  }

  for (const p of planAlerts(s, new Date())) {
    await Notifications.scheduleNotificationAsync({
      identifier: p.id,
      content: { title: p.title, body: p.body, sound: !s.silent, data: p.url ? { url: p.url } : undefined },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: p.at,
        channelId: s.silent ? CHANNEL_SILENT : CHANNEL,
      },
    });
  }
}
