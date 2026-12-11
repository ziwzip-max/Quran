// Links that open the app (widgets, the Quick Settings tile): known screens
// open directly, anything else lands on the home screen.
const DIRECT = ["tasbih", "kids", "recite-search", "prayer", "review", "bookmarks"];

export function redirectSystemPath({
  path,
}: { path: string; initial: boolean }) {
  const rest = path.replace(/^[a-z]+:\/\//, "").replace(/^\/+/, "");
  const [route, query = ""] = rest.split("?");
  const parts = route.split("/").filter(Boolean);
  if (parts[0] === "surah" && /^\d+$/.test(parts[1] ?? "") && +parts[1] >= 1 && +parts[1] <= 114) {
    const verse = /(?:^|&)verse=(\d+)/.exec(query)?.[1];
    return verse ? `/surah/${parts[1]}?verse=${verse}` : `/surah/${parts[1]}`;
  }
  return DIRECT.includes(parts[0] ?? "") ? `/${parts[0]}` : '/';
}
