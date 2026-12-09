import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as DocumentPicker from "expo-document-picker";
import { resetAnnotations } from "@/utils/annotations";

export const ALL_DATA_KEYS = [
  "al_hifz_bookmarks",
  "al_hifz_mastery",
  "al_hifz_daily_counts",
  "al_hifz_settings",
  "al_hifz_history",
  "al_hifz_reviews",
  "al_hifz_pins",
  "al_hifz_last_surah",
  "al_hifz_search_history",
  "al_hifz_prayer",
  "al_hifz_notes",
  "al_hifz_goal",
  "al_hifz_khatma",
  "al_hifz_page_marks",
  "al_hifz_widget",
  "al_hifz_prayer_log",
  "al_hifz_tasbih",
  "al_hifz_tasbih_vibrate",
  "al_hifz_ramadan",
  "al_hifz_mem_plan",
  "al_hifz_great_read",
  "al_hifz_sessions",
  "al_hifz_tajweed_learnt",
  "al_hifz_journeys",
  "al_hifz_recordings",
  "al_hifz_zakat",
  "al_hifz_verse_reviews",
  "al_hifz_playlist",
  "al_hifz_tafsir_source",
];

export interface ExportData {
  version: number;
  exportedAt: string;
  data: Record<string, any>;
}

async function buildBackupJson(): Promise<string> {
  const pairs = await AsyncStorage.multiGet(ALL_DATA_KEYS);
  const data: Record<string, any> = {};
  for (const [key, value] of pairs) {
    if (value !== null) {
      try {
        data[key] = JSON.parse(value);
      } catch {
        data[key] = value;
      }
    }
  }

  const exportPayload: ExportData = {
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  };

  return JSON.stringify(exportPayload, null, 2);
}

const backupName = () => `al-hifz-backup-${new Date().toISOString().split("T")[0]}`;

export async function exportUserData(): Promise<void> {
  const json = await buildBackupJson();
  const filename = `${backupName()}.json`;

  if (Platform.OS === "web") {
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } else {
    // Android: save straight into a folder the user picks (e.g. Téléchargements).
    if (Platform.OS === "android") {
      const saf = FileSystem.StorageAccessFramework;
      const perm = await saf.requestDirectoryPermissionsAsync();
      if (!perm.granted) throw new Error("cancelled");
      const uri = await saf.createFileAsync(perm.directoryUri, filename.replace(/\.json$/, ""), "application/json");
      await FileSystem.writeAsStringAsync(uri, json, { encoding: FileSystem.EncodingType.UTF8 });
      return;
    }
    const path = (FileSystem.documentDirectory ?? FileSystem.cacheDirectory ?? "") + filename;
    await FileSystem.writeAsStringAsync(path, json, { encoding: FileSystem.EncodingType.UTF8 });
    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(path, {
        mimeType: "application/json",
        dialogTitle: "مشاركة نسخة احتياطية",
        UTI: "public.json",
      });
    }
  }
}

export async function importUserData(
  onReload: () => Promise<void>
): Promise<{ success: boolean; error?: string }> {
  try {
    let jsonText: string;

    if (Platform.OS === "web") {
      jsonText = await pickFileWeb();
    } else {
      const result = await DocumentPicker.getDocumentAsync({
        type: "application/json",
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return { success: false, error: "cancelled" };
      }

      const uri = result.assets[0].uri;
      jsonText = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.UTF8,
      });
    }

    const parsed: ExportData = JSON.parse(jsonText);

    if (!parsed.version || !parsed.data || typeof parsed.data !== "object") {
      return { success: false, error: "invalid_format" };
    }

    const pairs: [string, string][] = [];
    for (const key of ALL_DATA_KEYS) {
      if (parsed.data[key] !== undefined) {
        pairs.push([key, JSON.stringify(parsed.data[key])]);
      }
    }

    if (pairs.length === 0) {
      return { success: false, error: "no_data" };
    }

    await AsyncStorage.multiSet(pairs);
    resetAnnotations();
    await onReload();

    return { success: true };
  } catch (e: any) {
    if (e?.message === "cancelled") return { success: false, error: "cancelled" };
    return { success: false, error: "parse_error" };
  }
}

function pickFileWeb(): Promise<string> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json,.json";
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) {
        reject(new Error("cancelled"));
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => resolve(ev.target?.result as string);
      reader.onerror = () => reject(new Error("read_error"));
      reader.readAsText(file);
    };
    input.oncancel = () => reject(new Error("cancelled"));
    input.click();
  });
}


// ── Automatic weekly backup (Android): a folder is chosen once, then a dated file is written there. ──

const AUTO_BACKUP_KEY = "al_hifz_autobackup"; // device-specific, so not part of the exported data
const WEEK = 7 * 24 * 3600 * 1000;

export interface AutoBackup {
  dir: string;
  last: number;
}

export async function getAutoBackup(): Promise<AutoBackup | null> {
  try {
    const raw = await AsyncStorage.getItem(AUTO_BACKUP_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function writeBackupTo(dir: string): Promise<void> {
  const saf = FileSystem.StorageAccessFramework;
  const uri = await saf.createFileAsync(dir, backupName(), "application/json");
  await FileSystem.writeAsStringAsync(uri, await buildBackupJson(), { encoding: FileSystem.EncodingType.UTF8 });
}

/** Asks for a folder and writes the first backup. Returns false when the user cancels. */
export async function enableAutoBackup(): Promise<boolean> {
  if (Platform.OS !== "android") return false;
  const perm = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!perm.granted) return false;
  await writeBackupTo(perm.directoryUri);
  await AsyncStorage.setItem(AUTO_BACKUP_KEY, JSON.stringify({ dir: perm.directoryUri, last: Date.now() }));
  return true;
}

export async function disableAutoBackup(): Promise<void> {
  await AsyncStorage.removeItem(AUTO_BACKUP_KEY);
}

/** Called at launch: writes a new backup when the last one is more than a week old. */
export async function runAutoBackupIfDue(): Promise<void> {
  if (Platform.OS !== "android") return;
  const cfg = await getAutoBackup();
  if (!cfg || Date.now() - cfg.last < WEEK) return;
  try {
    await writeBackupTo(cfg.dir);
    await AsyncStorage.setItem(AUTO_BACKUP_KEY, JSON.stringify({ ...cfg, last: Date.now() }));
  } catch {
    // The folder may have been removed or the permission revoked: stop trying.
    await disableAutoBackup();
  }
}
