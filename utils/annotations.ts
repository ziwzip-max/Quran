import { useEffect, useState, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const ANNOTATIONS_KEY = "al_hifz_notes";

export type HighlightColor = "gold" | "green" | "blue" | "rose";

export const HIGHLIGHTS: Record<HighlightColor, { label: string; bg: string }> = {
  gold: { label: "ذهبي", bg: "#D8B65A55" },
  green: { label: "أخضر", bg: "#4CC38A55" },
  blue: { label: "أزرق", bg: "#7AA7E066" },
  rose: { label: "وردي", bg: "#E58A9266" },
};

export interface Annotation {
  note?: string;
  color?: HighlightColor;
  updatedAt: number;
}

export type AnnotationMap = Record<string, Annotation>;

export const verseKey = (surah: number, verse: number) => `${surah}:${verse}`;

/** Applies a change to one verse's annotation; an annotation with neither note nor colour is removed. Pure. */
export function withAnnotation(map: AnnotationMap, key: string, patch: { note?: string | null; color?: HighlightColor | null }, now = Date.now()): AnnotationMap {
  const cur = map[key] ?? { updatedAt: now };
  const next: Annotation = { ...cur, updatedAt: now };
  if (patch.note !== undefined) {
    const n = patch.note?.trim();
    if (n) next.note = n;
    else delete next.note;
  }
  if (patch.color !== undefined) {
    if (patch.color) next.color = patch.color;
    else delete next.color;
  }
  const out = { ...map };
  if (!next.note && !next.color) delete out[key];
  else out[key] = next;
  return out;
}

const listeners = new Set<(m: AnnotationMap) => void>();
let current: AnnotationMap | null = null;

async function load(): Promise<AnnotationMap> {
  if (current) return current;
  try {
    const raw = await AsyncStorage.getItem(ANNOTATIONS_KEY);
    current = raw ? JSON.parse(raw) : {};
  } catch {
    current = {};
  }
  return current!;
}

/** Drops the in-memory copy (after a backup import). */
export function resetAnnotations() {
  current = null;
  load().then((m) => listeners.forEach((l) => l(m)));
}

export function useAnnotations() {
  const [map, setMap] = useState<AnnotationMap>(current ?? {});
  useEffect(() => {
    let alive = true;
    load().then((m) => alive && setMap(m));
    listeners.add(setMap);
    return () => {
      alive = false;
      listeners.delete(setMap);
    };
  }, []);
  const update = useCallback(async (surah: number, verse: number, patch: { note?: string | null; color?: HighlightColor | null }) => {
    const base = await load();
    current = withAnnotation(base, verseKey(surah, verse), patch);
    listeners.forEach((l) => l(current!));
    await AsyncStorage.setItem(ANNOTATIONS_KEY, JSON.stringify(current));
  }, []);
  return { map, update };
}
