// Which home sections and discover tiles are shown, and in what order.
export const HOME_LAYOUT_KEY = "al_hifz_home_layout";

export const HOME_SECTIONS = [
  { id: "season", label: "بطاقة رمضان والجمعة" },
  { id: "plan", label: "خطة الحفظ" },
  { id: "khatma", label: "الختمة" },
  { id: "tiles", label: "اكتشف" },
  { id: "reflect", label: "آية للتدبّر" },
] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number]["id"];

export interface HomeLayout {
  hiddenSections: HomeSection[];
  hiddenTiles: string[];
  /** Tile ids in display order; unknown or new tiles go to the end. */
  tileOrder: string[];
}

export const DEFAULT_HOME_LAYOUT: HomeLayout = { hiddenSections: [], hiddenTiles: [], tileOrder: [] };

export function orderTiles<T extends { id: string }>(tiles: T[], layout: HomeLayout, includeHidden = false): T[] {
  const pos = new Map(layout.tileOrder.map((id, i) => [id, i]));
  return tiles
    .map((t, i) => ({ t, k: pos.get(t.id) ?? 1000 + i }))
    .sort((a, b) => a.k - b.k)
    .map(({ t }) => t)
    .filter((t) => includeHidden || !layout.hiddenTiles.includes(t.id));
}

/** Moves a tile one place earlier (-1) or later (+1) in the full order. */
export function moveTile(ids: string[], id: string, dir: -1 | 1): string[] {
  const i = ids.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return ids;
  const out = [...ids];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
