"use no memo";
import type { WidgetTaskHandlerProps } from "react-native-android-widget";
import { renderWidget } from "@/widgets/render";

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  switch (props.widgetAction) {
    case "WIDGET_ADDED":
    case "WIDGET_UPDATE":
    case "WIDGET_RESIZED":
    case "WIDGET_CLICK": // only the refresh button emits a click; the rest opens the app directly
      props.renderWidget(await renderWidget(props.widgetInfo.widgetName, props.widgetInfo));
      break;
    default:
      break;
  }
}
