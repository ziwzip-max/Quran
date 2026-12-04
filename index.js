// Native entry: the app, plus the task that draws the Android home-screen widgets.
import "expo-router/entry";
import { registerWidgetTaskHandler } from "react-native-android-widget";
import { widgetTaskHandler } from "./widgets/task-handler";

registerWidgetTaskHandler(widgetTaskHandler);
