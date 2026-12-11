import test from "node:test";
import assert from "node:assert/strict";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { buildWidgetTree } from "./shims/widget-lib";
import { renderWidget, WIDGET_NAMES } from "@/widgets/render";

type Tree = { type: string; props: Record<string, unknown>; children?: Tree[] };
const plain = (x: string) => x.replace(/[\u064B-\u065F\u0670]/g, "");
const texts = (t: Tree): string[] => [plain(String(t.props.text ?? "")), ...(t.children ?? []).flatMap(texts)].filter(Boolean);

const sizes = [{ width: 250, height: 110 }, { width: 110, height: 110 }, { width: 320, height: 200 }, { width: 250, height: 80 }, { width: 110, height: 50 }, { width: 400, height: 420 }];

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

test("prayer verses widget: memorised only, button in the header, text grows with the size", async () => {
  await AsyncStorage.removeItem("al_hifz_prayer_verses_widget");
  const tree = async (width: number, height: number) => buildWidgetTree((await renderWidget("PrayerVerses", { width, height })).light) as Tree;
  const at = async (width: number, height: number) => texts(await tree(width, height));
  await AsyncStorage.setItem("al_hifz_mastery", "{}");
  assert.ok((await at(250, 110)).some((x) => x.includes("لا توجد آيات محفوظة")));
  const m: Record<string, number> = {};
  for (let v = 1; v <= 42; v++) m[`80:${v}`] = 3;
  for (let v = 1; v <= 4; v++) m[`112:${v}`] = 3;
  await AsyncStorage.setItem("al_hifz_mastery", JSON.stringify(m));
  const small = await tree(250, 110);
  // The button is in the first row, with the title.
  const header = texts(small.children![0]);
  assert.ok(header.some((x) => x.includes("اقتراح آخر")), header.join(" | "));
  assert.ok(header.some((x) => x.startsWith("آيات لصلاة")), header.join(" | "));
  const smallLines = JSON.stringify(small).match(/"maxLines":(\d+)/g)!;
  assert.ok(texts(small).some((x) => x.includes("عبس")), texts(small).join(" | "));
  const large = await tree(320, 420);
  assert.ok(texts(large).some((x) => x.startsWith("الركعة")));
  const sum = (t: Tree) => [...JSON.stringify(t).matchAll(/"maxLines":(\d+)/g)].reduce((a, x) => a + Number(x[1]), 0);
  assert.ok(sum(large) > sum(small), `${sum(large)} > ${sum(small)} ${smallLines}`);
  const { updatePrayerVersesState } = await import("@/widgets/render");
  const before = (await at(250, 110)).join(" ");
  await updatePrayerVersesState("PV_NEXT");
  assert.notEqual((await at(250, 110)).join(" "), before);
});

import { readFileSync, readdirSync } from "node:fs";

test("widget files opt out of the React Compiler (it breaks widget rendering)", () => {
  for (const f of readdirSync("widgets")) {
    const src = readFileSync(`widgets/${f}`, "utf8");
    assert.ok(src.startsWith('"use no memo";'), `widgets/${f} must start with "use no memo"`);
  }
});
