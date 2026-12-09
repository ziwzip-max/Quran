// Links that open the app (widgets, the Quick Settings tile) land on the home
// screen, except the few screens a system shortcut opens directly.
const DIRECT = ["tasbih", "kids", "recite-search"];

export function redirectSystemPath({
  path,
}: { path: string; initial: boolean }) {
  const name = path.replace(/^[a-z]+:\/\//, "").replace(/^\/+/, "").split(/[/?#]/)[0];
  return DIRECT.includes(name) ? `/${name}` : '/';
}
