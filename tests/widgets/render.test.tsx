import test from "node:test";
import assert from "node:assert/strict";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { buildWidgetTree } from "./shims/widget-lib";
import { renderWidget, WIDGET_NAMES } from "@/widgets/render";

type Tree = { type: string; props: Record<string, unknown>; children?: Tree[] };
const plain = (x: string) => x.replace(/[\u064B-\u065F\u0670]/g, "");
const texts = (t: Tree): string[] => [plain(String(t.props.text ?? "")), ...(t.children ?? []).flatMap(texts)].filter(Boolean);

const sizes = [{ width: 250, height: 110 }, { width: 110, height: 110 }, { width: 320, height: 200 }, { width: 250, height: 80 }];

test("every widget builds a valid tree, light and dark, at several sizes", async () => {
  for (const name of WIDGET_NAMES) {
    for (const s of sizes) {
      const out = await renderWidget(name, s);
      for (const variant of [out.light, out.dark]) {
        const tree = buildWidgetTree(variant) as Tree;
        assert.ok(tree.type && (tree.children?.length ?? 0) > 0, name);
        const all = texts(tree);
        assert.ok(!all.some((x) => x.includes("تعذّر عرض الأداة")), `${name} fell back to the error view: ${all.join(" | ")}`);
      }
    }
  }
});

test("widgets read the app's saved data", async () => {
  await AsyncStorage.setItem("al_hifz_widget", JSON.stringify({ dueCount: 7 }));
  await AsyncStorage.setItem("al_hifz_last_surah", JSON.stringify({ surahNumber: 18, progress: 40 }));
  await AsyncStorage.setItem("al_hifz_prayer", JSON.stringify({ place: { kind: "city", id: "sfax" } }));
  const review = texts(buildWidgetTree((await renderWidget("ReviewDue")).light) as Tree);
  assert.ok(review.includes("7"), review.join(" | "));
  const cont = texts(buildWidgetTree((await renderWidget("ContinueReading")).light) as Tree);
  assert.ok(cont.some((x) => x.includes("الكهف")), cont.join(" | "));
  const prayer = texts(buildWidgetTree((await renderWidget("NextPrayer")).light) as Tree);
  assert.ok(prayer.includes("صفاقس"), prayer.join(" | "));
});

import { readFileSync, readdirSync } from "node:fs";

test("widget files opt out of the React Compiler (it breaks widget rendering)", () => {
  for (const f of readdirSync("widgets")) {
    const src = readFileSync(`widgets/${f}`, "utf8");
    assert.ok(src.startsWith('"use no memo";'), `widgets/${f} must start with "use no memo"`);
  }
});
