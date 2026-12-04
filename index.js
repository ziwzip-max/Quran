// App entry. On Android it also registers the task that draws the home-screen widgets.
import { Platform } from "react-native";
import "expo-router/entry";

if (Platform.OS === "android") {
  const { registerWidgetTaskHandler } = require("react-native-android-widget");
  const { widgetTaskHandler } = require("./widgets/task-handler");
  registerWidgetTaskHandler(widgetTaskHandler);
}
