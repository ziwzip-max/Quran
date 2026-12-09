import React, { createContext, useContext, useState, useCallback, useRef, useEffect, ReactNode } from "react";
import { Platform } from "react-native";
import { Audio } from "expo-av";
import { useSettings } from "@/contexts/SettingsContext";
import { RECITERS_LIST, DEFAULT_RECITER_ID } from "@/constants/themes";
import { SURAHS } from "@/constants/quranData";
import * as FileSystem from "expo-file-system/legacy";

interface AudioContextValue {
  currentKey: string | null;
  currentSurahNum: number | null;
  currentVerseNum: number | null;
  isLoading: boolean;
  isPlaying: boolean;
  playbackPosition: number;
  playbackDuration: number;
  isSurahMode: boolean;
  downloadProgress: { surahNum: number; percent: number } | null;
  downloadSurah: (surahNum: number) => Promise<void>;
  sleepTimer: number | null;
  sleepTimerActive: boolean;
  sleepTimerRemaining: number | null;
  setSleepTimer: (minutes: number | null) => void;
  play: (surahNum: number, verseNum: number) => Promise<void>;
  stop: () => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  playNext: (surahNum: number, verseNum: number) => Promise<void>;
  /** Plays verses `from`–`to` of a surah `times` times (0 = until stopped), pausing `pauseSec` between rounds. */
  playRange: (surahNum: number, from: number, to: number, times: number, pauseSec: number) => Promise<void>;
  rangeRepeat: RangeRepeat | null;
}

export interface RangeRepeat {
  surahNum: number;
  from: number;
  to: number;
  times: number;
  pauseSec: number;
  round: number;
}

const AudioCtx = createContext<AudioContextValue | null>(null);

function padNum(n: number, len: number): string {
  return n.toString().padStart(len, "0");
}

export function AudioProvider({ children }: { children: ReactNode }) {
  const { reciterId, playbackRate, repeatMode, continuousPlay } = useSettings();

  const soundRef = useRef<Audio.Sound | null>(null);
  const [currentKey, setCurrentKey] = useState<string | null>(null);
  const [currentSurahNum, setCurrentSurahNum] = useState<number | null>(null);
  const [currentVerseNum, setCurrentVerseNum] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackPosition, setPlaybackPosition] = useState(0);
  const [playbackDuration, setPlaybackDuration] = useState(0);

  const [downloadProgress, setDownloadProgress] = useState<{ surahNum: number; percent: number } | null>(null);

  const [sleepTimer, setSleepTimerValue] = useState<number | null>(null);
  const [sleepTimerRemaining, setSleepTimerRemaining] = useState<number | null>(null);
  const sleepTimerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Latest `stop`, so the sleep-timer interval never calls a stale copy.
  const stopRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (sleepTimer !== null) {
      setSleepTimerRemaining(sleepTimer * 60);
      if (sleepTimerIntervalRef.current) clearInterval(sleepTimerIntervalRef.current);
      sleepTimerIntervalRef.current = setInterval(() => {
        setSleepTimerRemaining((prev) => {
          if (prev === null || prev <= 0) {
            if (sleepTimerIntervalRef.current) clearInterval(sleepTimerIntervalRef.current);
            stopRef.current();
            setSleepTimerValue(null);
            return null;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (sleepTimerIntervalRef.current) clearInterval(sleepTimerIntervalRef.current);
      setSleepTimerRemaining(null);
    }
    return () => {
      if (sleepTimerIntervalRef.current) clearInterval(sleepTimerIntervalRef.current);
    };
  }, [sleepTimer]);

  const setSleepTimer = useCallback((minutes: number | null) => {
    setSleepTimerValue(minutes);
  }, []);

  useEffect(() => {
    Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      staysActiveInBackground: true,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });
  }, []);

  const reciterIdRef = useRef(reciterId);
  const playbackRateRef = useRef(playbackRate);
  const repeatModeRef = useRef(repeatMode);
  const continuousPlayRef = useRef(continuousPlay);
  const repeatCounterRef = useRef(0);
  // Verse-range repetition for memorisation; null when not active.
  const rangeRef = useRef<RangeRepeat | null>(null);
  const [rangeRepeat, setRangeRepeat] = useState<RangeRepeat | null>(null);
  const setRange = (r: RangeRepeat | null) => { rangeRef.current = r; setRangeRepeat(r); };
  const currentSurahNumRef = useRef<number | null>(null);
  const currentVerseNumRef = useRef<number | null>(null);

  useEffect(() => { reciterIdRef.current = reciterId; }, [reciterId]);
  useEffect(() => { playbackRateRef.current = playbackRate; }, [playbackRate]);
  useEffect(() => { repeatModeRef.current = repeatMode; }, [repeatMode]);
  useEffect(() => { continuousPlayRef.current = continuousPlay; }, [continuousPlay]);

  const playInternalRef = useRef<((surahNum: number, verseNum: number) => Promise<void>) | null>(null);
  const playSurahInternalRef = useRef<((surahNum: number) => Promise<void>) | null>(null);

  const stop = useCallback(async () => {
    if (soundRef.current) {
      try {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
      } catch {}
      soundRef.current = null;
    }
    setCurrentKey(null);
    setCurrentSurahNum(null);
    setCurrentVerseNum(null);
    currentSurahNumRef.current = null;
    currentVerseNumRef.current = null;
    setIsPlaying(false);
    setIsLoading(false);
    setPlaybackPosition(0);
    setPlaybackDuration(0);
    repeatCounterRef.current = 0;
    setRange(null);
  }, []);
  stopRef.current = stop;

  const pause = useCallback(async () => {
    if (soundRef.current) {
      try {
        await soundRef.current.pauseAsync();
        setIsPlaying(false);
      } catch {}
    }
  }, []);

  const resume = useCallback(async () => {
    const range = rangeRef.current;
    if (!soundRef.current && range) {
      // In the pause between two rounds of a range: start the next round now.
      // A fresh object makes the pending timed start see a different range and skip.
      const now = { ...range };
      rangeRef.current = now;
      setRangeRepeat(now);
      await playInternalRef.current?.(now.surahNum, now.from);
      return;
    }
    if (soundRef.current) {
      try {
        await soundRef.current.playAsync();
        setIsPlaying(true);
      } catch {}
    }
  }, []);

  const playSurahInternal = useCallback(async (surahNum: number) => {
    if (soundRef.current) {
      try {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
      } catch {}
      soundRef.current = null;
    }

    const surahKey = `surah:${surahNum}`;
    setCurrentKey(surahKey);
    setCurrentSurahNum(surahNum);
    setCurrentVerseNum(null);
    currentSurahNumRef.current = surahNum;
    currentVerseNumRef.current = null;
    setIsLoading(true);
    setPlaybackPosition(0);
    setPlaybackDuration(0);

    try {
      const rid = reciterIdRef.current ?? DEFAULT_RECITER_ID;
      const reciterEntry = RECITERS_LIST.find((r) => r.id === rid);
      const surahPadded = padNum(surahNum, 3);
      const remoteUrl = reciterEntry?.surahUrl?.replace("{SSS}", surahPadded) ?? "";

      if (!remoteUrl) {
        setIsLoading(false);
        setCurrentKey(null);
        return;
      }

      const cacheKey = `${rid}_${surahPadded}`;
      const localUri = FileSystem.cacheDirectory ? FileSystem.cacheDirectory + "audio/" + cacheKey + ".mp3" : null;
      let uri = remoteUrl;

      if (Platform.OS !== 'web' && localUri) {
        const info = await FileSystem.getInfoAsync(localUri);
        if (info.exists) {
          uri = localUri;
        } else {
          (async () => {
            try {
              const dir = FileSystem.cacheDirectory + "audio/";
              const dirInfo = await FileSystem.getInfoAsync(dir);
              if (!dirInfo.exists) {
                await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
              }
              await FileSystem.downloadAsync(remoteUrl, localUri);
            } catch {}
          })();
        }
      }

      const { sound } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: true }
      );

      if (playbackRateRef.current !== 1.0) {
        try { await sound.setRateAsync(playbackRateRef.current, true); } catch {}
      }

      soundRef.current = sound;
      setIsLoading(false);
      setIsPlaying(true);

      sound.setOnPlaybackStatusUpdate(async (status) => {
        if (!status.isLoaded) return;
        setPlaybackPosition(status.positionMillis ?? 0);
        if (status.durationMillis) setPlaybackDuration(status.durationMillis);

        if (status.didJustFinish) {
          setPlaybackPosition(0);
          const rMode = repeatModeRef.current;
          const sNum = currentSurahNumRef.current;

          if (rMode > 0 && repeatCounterRef.current < rMode - 1) {
            repeatCounterRef.current += 1;
            try { await sound.replayAsync(); } catch {}
          } else if (continuousPlayRef.current && sNum !== null && sNum < 114) {
            repeatCounterRef.current = 0;
            if (playSurahInternalRef.current) {
              await playSurahInternalRef.current(sNum + 1);
            }
          } else {
            repeatCounterRef.current = 0;
            setIsPlaying(false);
            setCurrentKey(null);
            try { sound.unloadAsync(); } catch {}
            soundRef.current = null;
          }
        }
      });
    } catch {
      setIsLoading(false);
      setIsPlaying(false);
      setCurrentKey(null);
    }
  }, []);

  playSurahInternalRef.current = playSurahInternal;

  const playInternal = useCallback(async (surahNum: number, verseNum: number) => {
    if (soundRef.current) {
      try {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
      } catch {}
      soundRef.current = null;
    }

    const key = `${surahNum}:${verseNum}`;
    setCurrentKey(key);
    setCurrentSurahNum(surahNum);
    setCurrentVerseNum(verseNum);
    currentSurahNumRef.current = surahNum;
    currentVerseNumRef.current = verseNum;
    setIsLoading(true);
    setPlaybackPosition(0);
    setPlaybackDuration(0);

    try {
      const rid = reciterIdRef.current ?? DEFAULT_RECITER_ID;
      const reciterEntry = RECITERS_LIST.find((r) => r.id === rid);
      const folder = reciterEntry?.folder ?? "Alafasy_128kbps";
      const surahPadded = padNum(surahNum, 3);
      const versePadded = padNum(verseNum, 3);
      const remoteUrl = `https://everyayah.com/data/${folder}/${surahPadded}${versePadded}.mp3`;

      const cacheKey = `${rid}_${surahPadded}${versePadded}`;
      const localUri = FileSystem.cacheDirectory ? FileSystem.cacheDirectory + "audio/" + cacheKey + ".mp3" : null;
      let uri = remoteUrl;

      if (Platform.OS !== 'web' && localUri) {
        const info = await FileSystem.getInfoAsync(localUri);
        if (info.exists) {
          uri = localUri;
        } else {
          (async () => {
            try {
              const dir = FileSystem.cacheDirectory + "audio/";
              const dirInfo = await FileSystem.getInfoAsync(dir);
              if (!dirInfo.exists) {
                await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
              }
              await FileSystem.downloadAsync(remoteUrl, localUri);
            } catch {}
          })();
        }
      }

      const { sound } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: true }
      );

      if (playbackRateRef.current !== 1.0) {
        try { await sound.setRateAsync(playbackRateRef.current, true); } catch {}
      }

      soundRef.current = sound;
      setIsLoading(false);
      setIsPlaying(true);

      sound.setOnPlaybackStatusUpdate(async (status) => {
        if (!status.isLoaded) return;
        setPlaybackPosition(status.positionMillis ?? 0);
        if (status.durationMillis) setPlaybackDuration(status.durationMillis);

        if (status.didJustFinish) {
          setPlaybackPosition(0);
          const rMode = repeatModeRef.current;
          const sNum = currentSurahNumRef.current;
          const vNum = currentVerseNumRef.current;

          const range = rangeRef.current;
          if (rMode > 0 && repeatCounterRef.current < rMode - 1) {
            repeatCounterRef.current += 1;
            try { await sound.replayAsync(); } catch {}
          } else if (range && sNum === range.surahNum && vNum !== null) {
            repeatCounterRef.current = 0;
            if (vNum < range.to) {
              await playInternalRef.current?.(sNum, vNum + 1);
            } else if (range.times === 0 || range.round < range.times) {
              const next = { ...range, round: range.round + 1 };
              setRange(next);
              try { await sound.unloadAsync(); } catch {}
              soundRef.current = null;
              setIsPlaying(false);
              setTimeout(() => {
                // Only continue if the same range is still active (not stopped meanwhile).
                if (rangeRef.current === next) playInternalRef.current?.(next.surahNum, next.from);
              }, range.pauseSec * 1000);
            } else {
              setRange(null);
              setIsPlaying(false);
              setCurrentKey(null);
              try { sound.unloadAsync(); } catch {}
              soundRef.current = null;
            }
          } else if (continuousPlayRef.current && sNum !== null && vNum !== null) {
            repeatCounterRef.current = 0;
            const surah = SURAHS.find((s) => s.number === sNum);
            if (surah) {
              const nextIdx = surah.verses.findIndex((v) => v.number === vNum) + 1;
              if (nextIdx < surah.verses.length) {
                if (playInternalRef.current) {
                  await playInternalRef.current(sNum, surah.verses[nextIdx].number);
                }
              } else if (sNum < 114) {
                if (playInternalRef.current) {
                  await playInternalRef.current(sNum + 1, 1);
                }
              } else {
                setIsPlaying(false);
                setCurrentKey(null);
                try { sound.unloadAsync(); } catch {}
                soundRef.current = null;
              }
            }
          } else {
            repeatCounterRef.current = 0;
            setIsPlaying(false);
            setCurrentKey(null);
            try { sound.unloadAsync(); } catch {}
            soundRef.current = null;
          }
        }
      });
    } catch {
      setIsLoading(false);
      setIsPlaying(false);
      setCurrentKey(null);
    }
  }, []);

  playInternalRef.current = playInternal;

  const play = useCallback(async (surahNum: number, verseNum: number) => {
    const rid = reciterIdRef.current ?? DEFAULT_RECITER_ID;
    const reciterEntry = RECITERS_LIST.find((r) => r.id === rid);
    const isSurah = !!reciterEntry?.surahUrl;

    if (isSurah) {
      const surahKey = `surah:${surahNum}`;
      if (currentKey === surahKey && isPlaying) {
        await pause();
        return;
      }
      if (currentKey === surahKey && !isPlaying) {
        await resume();
        return;
      }
      repeatCounterRef.current = 0;
      await playSurahInternal(surahNum);
    } else {
      const key = `${surahNum}:${verseNum}`;
      if (currentKey === key && isPlaying) {
        await pause();
        return;
      }
      if (currentKey === key && !isPlaying) {
        await resume();
        return;
      }
      repeatCounterRef.current = 0;
      setRange(null);
      await playInternal(surahNum, verseNum);
    }
  }, [currentKey, isPlaying, pause, resume, playInternal, playSurahInternal]);

  const playRange = useCallback(
    async (surahNum: number, from: number, to: number, times: number, pauseSec: number) => {
      await stop();
      repeatCounterRef.current = 0;
      setRange({ surahNum, from: Math.min(from, to), to: Math.max(from, to), times, pauseSec, round: 1 });
      await playInternal(surahNum, Math.min(from, to));
    },
    [stop, playInternal],
  );

  const playNext = useCallback(async (surahNum: number, verseNum: number) => {
    repeatCounterRef.current = 0;
    const rid = reciterIdRef.current ?? DEFAULT_RECITER_ID;
    const reciterEntry = RECITERS_LIST.find((r) => r.id === rid);
    const isSurah = !!reciterEntry?.surahUrl;

    if (isSurah) {
      if (surahNum < 114) {
        await playSurahInternal(surahNum + 1);
      }
    } else {
      const surah = SURAHS.find((s) => s.number === surahNum);
      if (!surah) return;
      const nextIdx = surah.verses.findIndex((v) => v.number === verseNum) + 1;
      if (nextIdx < surah.verses.length) {
        await playInternal(surahNum, surah.verses[nextIdx].number);
      } else if (surahNum < 114) {
        await playInternal(surahNum + 1, 1);
      }
    }
  }, [playInternal, playSurahInternal]);

  const downloadSurah = useCallback(async (surahNum: number) => {
    if (Platform.OS === 'web') return;
    const rid = reciterIdRef.current ?? DEFAULT_RECITER_ID;
    const reciterEntry = RECITERS_LIST.find((r) => r.id === rid);
    if (!reciterEntry) return;

    const surahPadded = padNum(surahNum, 3);
    const dir = FileSystem.cacheDirectory + "audio/";
    const dirInfo = await FileSystem.getInfoAsync(dir);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    }

    if (reciterEntry.surahUrl) {
      const remoteUrl = reciterEntry.surahUrl.replace("{SSS}", surahPadded);
      const localUri = dir + `${rid}_${surahPadded}.mp3`;
      setDownloadProgress({ surahNum, percent: 0 });
      try {
        const downloadResumable = FileSystem.createDownloadResumable(
          remoteUrl,
          localUri,
          {},
          (downloadProgress) => {
            const progress = downloadProgress.totalBytesWritten / downloadProgress.totalBytesExpectedToWrite;
            setDownloadProgress({ surahNum, percent: progress * 100 });
          }
        );
        await downloadResumable.downloadAsync();
      } catch (e) {
        console.error("Download failed", e);
      } finally {
        setDownloadProgress(null);
      }
    } else {
      const surah = SURAHS.find((s) => s.number === surahNum);
      if (!surah) return;
      const folder = reciterEntry.folder ?? "Alafasy_128kbps";
      setDownloadProgress({ surahNum, percent: 0 });
      let completed = 0;
      for (const v of surah.verses) {
        const versePadded = padNum(v.number, 3);
        const remoteUrl = `https://everyayah.com/data/${folder}/${surahPadded}${versePadded}.mp3`;
        const localUri = dir + `${rid}_${surahPadded}${versePadded}.mp3`;
        const info = await FileSystem.getInfoAsync(localUri);
        if (!info.exists) {
          try {
            await FileSystem.downloadAsync(remoteUrl, localUri);
          } catch {}
        }
        completed++;
        setDownloadProgress({ surahNum, percent: (completed / surah.verses.length) * 100 });
      }
      setDownloadProgress(null);
    }
  }, []);

  const rid = reciterId ?? DEFAULT_RECITER_ID;
  const reciterEntry = RECITERS_LIST.find((r) => r.id === rid);
  const isSurahMode = !!reciterEntry?.surahUrl;

  return (
    <AudioCtx.Provider value={{
      currentKey, currentSurahNum, currentVerseNum,
      isLoading, isPlaying, playbackPosition, playbackDuration,
      isSurahMode,
      downloadProgress,
      downloadSurah,
      sleepTimer,
      sleepTimerActive: sleepTimer !== null,
      sleepTimerRemaining,
      setSleepTimer,
      play, stop, pause, resume, playNext,
      playRange, rangeRepeat,
    }}>
      {children}
    </AudioCtx.Provider>
  );
}

export function useAudio() {
  const ctx = useContext(AudioCtx);
  if (!ctx) throw new Error("useAudio must be used within AudioProvider");
  return ctx;
}

/** Directory where downloaded recitations are kept. */
export const AUDIO_DIR = Platform.OS === "web" ? "" : FileSystem.cacheDirectory + "audio/";

/** Whether a surah's recitation by this reciter is fully on the device (native only). */
export async function isSurahOffline(reciterId: string | null | undefined, surahNum: number): Promise<boolean> {
  if (Platform.OS === "web") return false;
  const rid = reciterId ?? DEFAULT_RECITER_ID;
  const entry = RECITERS_LIST.find((r) => r.id === rid);
  const surah = SURAHS.find((s) => s.number === surahNum);
  if (!entry || !surah) return false;
  const sss = padNum(surahNum, 3);
  const files = entry.surahUrl
    ? [`${rid}_${sss}.mp3`]
    : [surah.verses[0], surah.verses[surah.verses.length - 1]].map((v) => `${rid}_${sss}${padNum(v.number, 3)}.mp3`);
  for (const f of files) {
    const info = await FileSystem.getInfoAsync(AUDIO_DIR + f);
    if (!info.exists) return false;
  }
  return true;
}

/** Deletes every downloaded recitation. */
export async function clearOfflineAudio(): Promise<void> {
  if (Platform.OS === "web") return;
  await FileSystem.deleteAsync(AUDIO_DIR, { idempotent: true });
}
