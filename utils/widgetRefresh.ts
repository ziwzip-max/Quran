import { Platform } from "react-native";

/** Redraws the home-screen widgets after the app's data changed (Android only). */
export async function refreshWidgets(): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    const { requestWidgetUpdate } = await import("react-native-android-widget");
    const { renderWidget, WIDGET_NAMES } = await import("@/widgets/render");
    await Promise.all(WIDGET_NAMES.map((widgetName) => requestWidgetUpdate({ widgetName, renderWidget: (info) => renderWidget(widgetName, info) })));
  } catch {}
}
