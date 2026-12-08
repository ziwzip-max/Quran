// In-app update check: compares the installed version with the APK published on
// the project's GitHub release "android-latest".
export const RELEASE_API = "https://api.github.com/repos/ziwzip-max/Quran/releases/tags/android-latest";
export const RELEASE_PAGE = "https://github.com/ziwzip-max/Quran/releases/tag/android-latest";
export const UPDATE_CHECK_KEY = "al_hifz_update_check";

/** -1, 0 or 1 comparing dotted versions ("1.10.0" > "1.9.2"). */
export function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/i, "").split(/[.+-]/).map((x) => parseInt(x, 10) || 0);
  const pb = b.replace(/^v/i, "").split(/[.+-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length, 3); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d > 0 ? 1 : -1;
  }
  return 0;
}

/** Version written in the release (name, tag body or asset name), e.g. "Al-Hifz 1.4.0". */
export function versionFromRelease(r: { name?: string | null; body?: string | null; assets?: { name: string }[] }): string | null {
  const sources = [r.name ?? "", r.body ?? "", ...(r.assets ?? []).map((a) => a.name)];
  for (const s of sources) {
    const m = s.match(/(\d+\.\d+\.\d+)/);
    if (m) return m[1];
  }
  return null;
}

export interface UpdateInfo {
  latest: string;
  apkUrl: string | null;
  newer: boolean;
}

export async function checkForUpdate(current: string): Promise<UpdateInfo | null> {
  const res = await fetch(RELEASE_API, { headers: { Accept: "application/vnd.github+json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const r = await res.json();
  const latest = versionFromRelease(r);
  if (!latest) return null;
  const apk = (r.assets ?? []).find((a: { name: string }) => a.name.endsWith(".apk"));
  return { latest, apkUrl: apk?.browser_download_url ?? null, newer: compareVersions(latest, current) > 0 };
}
