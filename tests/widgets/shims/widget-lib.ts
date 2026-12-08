// Test stand-in for react-native-android-widget: the real widget primitives and tree builder,
// without the native module.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const base = "../../../node_modules/react-native-android-widget/lib/commonjs/";
export const { FlexWidget } = require(base + "widgets/FlexWidget.js");
export const { TextWidget } = require(base + "widgets/TextWidget.js");
export const { buildWidgetTree } = require(base + "api/build-widget-tree.js");
export type WidgetInfo = { widgetName: string; widgetId: number; width: number; height: number };
