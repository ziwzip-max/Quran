"use no memo";
import type { WidgetTaskHandlerProps } from "react-native-android-widget";
import { renderWidget, updatePrayerVersesState } from "@/widgets/render";
import { PV_MODE, PV_NEXT } from "@/utils/prayerVerses";

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  switch (props.widgetAction) {
    case "WIDGET_ADDED":
    case "WIDGET_UPDATE":
    case "WIDGET_RESIZED":
    case "WIDGET_CLICK": // the refresh and the prayer-verses buttons emit clicks; the rest opens the app directly
      if (props.clickAction === PV_NEXT || props.clickAction === PV_MODE) await updatePrayerVersesState(props.clickAction);
      props.renderWidget(await renderWidget(props.widgetInfo.widgetName, props.widgetInfo));
      break;
    default:
      break;
  }
}
