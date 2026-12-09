// The reader's own recitations: metadata in storage, audio files on the device.
export const RECORDINGS_KEY = "al_hifz_recordings";

export interface Recording {
  id: string;
  surah: number;
  from: number;
  to: number;
  /** Local file URI (native) or blob URL (web, lost on reload). */
  uri: string;
  durationMs: number;
  createdAt: number;
}

export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Newest first, at most `max` (older ones are dropped with their files by the caller). */
export function addRecording(list: Recording[], r: Recording, max = 50): { kept: Recording[]; dropped: Recording[] } {
  const all = [r, ...list.filter((x) => x.id !== r.id)];
  return { kept: all.slice(0, max), dropped: all.slice(max) };
}
