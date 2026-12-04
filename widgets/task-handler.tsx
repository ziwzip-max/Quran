import type { WidgetTaskHandlerProps } from "react-native-android-widget";
import { renderWidget } from "@/widgets/render";

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  switch (props.widgetAction) {
    case "WIDGET_ADDED":
    case "WIDGET_UPDATE":
    case "WIDGET_RESIZED":
      props.renderWidget(await renderWidget(props.widgetInfo.widgetName));
      break;
    default:
      break;
  }
}
