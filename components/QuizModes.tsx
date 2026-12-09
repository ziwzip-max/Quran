import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useSettings } from "@/contexts/SettingsContext";
import { useMastery } from "@/contexts/MasteryContext";
import { useSurface } from "@/utils/useSurface";
import { SURAHS } from "@/constants/quranData";
import { neighbourQuestion, orderOk, orderPuzzle, pick, quizPool, surahQuestion, verseText, type Ref } from "@/utils/quiz";
import { similarVerses } from "@/utils/mutashabihat";

const surahName = (n: number) => SURAHS[n - 1].nameArabic.replace(/^سُورَةُ\s*/u, "");
const refLabel = (r: Ref) => `${surahName(r.surah)} ${r.verse}`;

function useScore() {
  const [score, setScore] = useState({ ok: 0, total: 0 });
  const add = (ok: boolean) => {
    setScore((s) => ({ ok: s.ok + (ok ? 1 : 0), total: s.total + 1 }));
    if (ok) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  };
  return [score, add] as const;
}

function ScoreLine({ ok, total, note }: { ok: number; total: number; note: string }) {
  const { colors } = useSettings();
  return (
    <Text style={[styles.small, { color: colors.textMuted }]}>
      {note} • النتيجة {ok} / {total}
    </Text>
  );
}

function Btn({ label, onPress, tone, filled }: { label: string; onPress: () => void; tone?: string; filled?: boolean }) {
  const { colors } = useSettings();
  const c = tone ?? colors.gold;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.btn, { borderColor: c, backgroundColor: filled ? c : c + "14" }]}>
      <Text style={{ color: filled ? colors.bgDark : c, fontSize: 15, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

/** 75 — Recite the verse before or after the one shown, then check. */
export function NeighbourMode() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const { masteryMap } = useMastery();
  const pool = useMemo(() => quizPool(masteryMap), [masteryMap]);
  const [seed, setSeed] = useState(0);
  const q = useMemo(() => neighbourQuestion(pool, Math.random), [pool, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const [shown, setShown] = useState(false);
  const [score, add] = useScore();
  if (!q) return null;
  const next = (ok: boolean) => { add(ok); setShown(false); setSeed(seed + 1); };
  return (
    <View style={{ gap: 12 }}>
      <ScoreLine {...score} note={pool.length > 300 ? "من آياتك المحفوظة" : "من جزء عمّ أو آياتك"} />
      <View style={[styles.card, paper.surface("strong")]}>
        <Text style={[styles.small, { color: colors.gold }]}>{refLabel(q.shown)}</Text>
        <Text style={[styles.arabic, { color: colors.textPrimary, fontFamily: arabicFontFamily }]}>{verseText(q.shown)}</Text>
      </View>
      <Text style={[styles.title, { color: colors.textPrimary }]}>
        {q.direction === "after" ? "ما الآية التي بعدها؟" : "ما الآية التي قبلها؟"}
      </Text>
      {shown ? (
        <>
          <View style={[styles.card, { borderWidth: 1, borderColor: colors.gold, backgroundColor: colors.gold + "10" }]}>
            <Text style={[styles.small, { color: colors.gold }]}>{refLabel(q.answer)}</Text>
            <Text style={[styles.arabic, { color: colors.textPrimary, fontFamily: arabicFontFamily }]}>{verseText(q.answer)}</Text>
          </View>
          <View style={styles.row}>
            <View style={{ flex: 1 }}><Btn label="أصبت" tone={colors.success} onPress={() => next(true)} /></View>
            <View style={{ flex: 1 }}><Btn label="أخطأت" tone={colors.error} onPress={() => next(false)} /></View>
          </View>
        </>
      ) : (
        <Btn label="اقرأها غيبًا ثم اكشف" onPress={() => setShown(true)} />
      )}
    </View>
  );
}

/** 76 — Which surah is this verse from? Four choices. */
export function SurahMode() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const { masteryMap } = useMastery();
  const pool = useMemo(() => quizPool(masteryMap), [masteryMap]);
  const [seed, setSeed] = useState(0);
  const q = useMemo(() => surahQuestion(pool, Math.random), [pool, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const [chosen, setChosen] = useState<number | null>(null);
  const [score, add] = useScore();
  const choose = (s: number) => {
    if (chosen !== null) return;
    setChosen(s);
    add(s === q.verse.surah);
  };
  return (
    <View style={{ gap: 12 }}>
      <ScoreLine {...score} note="من أيّ سورة هذه الآية؟" />
      <View style={[styles.card, paper.surface("strong")]}>
        <Text style={[styles.arabic, { color: colors.textPrimary, fontFamily: arabicFontFamily }]}>{verseText(q.verse)}</Text>
      </View>
      <View style={styles.grid}>
        {q.choices.map((s) => {
          const right = chosen !== null && s === q.verse.surah;
          const wrong = chosen === s && s !== q.verse.surah;
          const tone = right ? colors.success : wrong ? colors.error : colors.border;
          return (
            <Pressable
              key={s}
              onPress={() => choose(s)}
              accessibilityRole="button"
              accessibilityLabel={surahName(s)}
              style={[styles.choice, { borderColor: tone, backgroundColor: right || wrong ? tone + "1A" : colors.bgCard }]}
            >
              <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: "600" }}>{surahName(s)}</Text>
            </Pressable>
          );
        })}
      </View>
      {chosen !== null && (
        <>
          <Text style={[styles.small, { color: colors.textSecondary, textAlign: "center" }]}>{refLabel(q.verse)}</Text>
          <Btn label="السؤال التالي" filled onPress={() => { setChosen(null); setSeed(seed + 1); }} />
        </>
      )}
    </View>
  );
}

/** 77 — Put the shuffled words of a verse back in order. */
export function OrderMode() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const { masteryMap } = useMastery();
  const pool = useMemo(() => quizPool(masteryMap), [masteryMap]);
  const [seed, setSeed] = useState(0);
  const ref = useMemo(() => pick(pool, Math.random), [pool, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const puzzle = useMemo(() => orderPuzzle(ref, Math.random), [ref]);
  const [picked, setPicked] = useState<number[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [score, add] = useScore();
  const done = picked.length === puzzle.words.length;
  const tap = (wi: number) => {
    const next = [...picked, wi];
    if (!orderOk(puzzle.words, next)) {
      setMistakes(mistakes + 1);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      return;
    }
    setPicked(next);
    if (next.length === puzzle.words.length) add(mistakes === 0);
  };
  const reset = () => { setPicked([]); setMistakes(0); setSeed(seed + 1); };
  const truncated = verseText(ref).split(/\s+/u).length > puzzle.words.length;
  return (
    <View style={{ gap: 12 }}>
      <ScoreLine {...score} note={`رتّب كلمات ${refLabel(ref)}${truncated ? " (أول الآية)" : ""}`} />
      <View style={[styles.card, paper.surface("strong"), { minHeight: 90 }]}>
        <Text style={[styles.arabic, { color: colors.textPrimary, fontFamily: arabicFontFamily }]}>
          {picked.map((wi) => puzzle.words[wi]).join(" ") || " "}
        </Text>
      </View>
      <View style={styles.wordWrap}>
        {puzzle.shuffled.map((wi) => {
          const used = picked.includes(wi);
          return (
            <Pressable
              key={wi}
              disabled={used || done}
              onPress={() => tap(wi)}
              accessibilityRole="button"
              accessibilityLabel={puzzle.words[wi]}
              style={[styles.word, { borderColor: colors.border, backgroundColor: colors.bgCard, opacity: used ? 0.25 : 1 }]}
            >
              <Text style={{ color: colors.textPrimary, fontSize: 20, fontFamily: arabicFontFamily }}>{puzzle.words[wi]}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.small, { color: mistakes ? colors.error : colors.textMuted, textAlign: "center" }]}>
        {done ? (mistakes ? `أتممتها مع ${mistakes} خطأ` : "أحسنت، بلا خطأ") : mistakes ? `${mistakes} خطأ` : "اضغط الكلمات بالترتيب"}
      </Text>
      {done ? <Btn label="آية أخرى" filled onPress={reset} /> : <Btn label="تخطَّ" onPress={reset} />}
    </View>
  );
}

const LEVELS = [0, 0.34, 0.67, 1];
const LEVEL_LABELS = ["كاملة", "ثلث مخفي", "ثلثان مخفيان", "مخفية كلها"];

/** 56 — Hide a surah's words little by little; tap a hidden word to peek. */
export function FadeMode() {
  const { colors, arabicFontFamily } = useSettings();
  const paper = useSurface();
  const { masteryMap } = useMastery();
  const surahs = useMemo(() => {
    const set = new Set(Object.entries(masteryMap).filter(([, l]) => l >= 1).map(([k]) => Number(k.split(":")[0])));
    return set.size ? [...set].sort((a, b) => a - b) : [1, 112, 113, 114];
  }, [masteryMap]);
  const [surah, setSurah] = useState(surahs[0]);
  const [level, setLevel] = useState(1);
  const [peek, setPeek] = useState<Set<string>>(new Set());
  const verses = SURAHS[surah - 1].verses.slice(0, 40);
  const warn = useMemo(() => new Set(verses.filter((v) => similarVerses(surah, v.number, 1, 0.75).length).map((v) => v.number)), [surah]); // eslint-disable-line react-hooks/exhaustive-deps
  // Hidden pattern: a fixed spread so each level hides the same words plus more.
  const hidden = (vi: number, wi: number) => (((wi * 37 + vi * 101 + 13) * 7919) % 1000) / 1000 < LEVELS[level];
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.wordWrap}>
        {surahs.slice(0, 30).map((s) => (
          <Pressable key={s} onPress={() => { setSurah(s); setPeek(new Set()); }} style={[styles.chip, { borderColor: s === surah ? colors.gold : colors.border, backgroundColor: s === surah ? colors.gold + "22" : "transparent" }]}>
            <Text style={{ color: s === surah ? colors.gold : colors.textSecondary, fontSize: 13 }}>{surahName(s)}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        {LEVEL_LABELS.map((l, i) => (
          <Pressable key={l} onPress={() => { setLevel(i); setPeek(new Set()); }} accessibilityRole="tab" accessibilityState={{ selected: level === i }} style={[styles.levelBtn, { borderColor: level === i ? colors.gold : colors.border, backgroundColor: level === i ? colors.gold + "22" : "transparent" }]}>
            <Text style={{ color: level === i ? colors.gold : colors.textSecondary, fontSize: 12 }}>{l}</Text>
          </Pressable>
        ))}
      </View>
      <View style={[styles.card, paper.surface("strong")]}>
        {verses.map((v, vi) => (
          <Text key={v.number} style={[styles.arabicSm, { fontFamily: arabicFontFamily, color: colors.textPrimary }]}>
            {v.text.trim().split(/\s+/u).map((w, wi) => {
              const key = `${v.number}:${wi}`;
              const hide = hidden(vi, wi) && !peek.has(key);
              return (
                <Text
                  key={wi}
                  onPress={hide ? () => setPeek(new Set(peek).add(key)) : undefined}
                  style={hide ? { color: "transparent", backgroundColor: colors.border, borderRadius: 4 } : undefined}
                >
                  {w}{" "}
                </Text>
              );
            })}
            <Text style={{ color: colors.gold }}>﴿{v.number}﴾</Text>
            {warn.has(v.number) ? <Text style={{ color: colors.error, fontSize: 13 }}> ⚠ متشابهة</Text> : null}
          </Text>
        ))}
        {SURAHS[surah - 1].verses.length > 40 && (
          <Text style={[styles.small, { color: colors.textMuted }]}>تظهر أول 40 آية؛ افتح السورة للبقية.</Text>
        )}
      </View>
      <Text style={[styles.small, { color: colors.textMuted, textAlign: "center" }]}>
        <Ionicons name="hand-left-outline" size={12} /> اضغط كلمة مخفية لكشفها. ⚠ = لها آيات متشابهة.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 12, padding: 14, gap: 8 },
  small: { fontSize: 12, textAlign: "auto" },
  title: { fontSize: 16, fontWeight: "700", textAlign: "center" },
  arabic: { fontSize: 23, lineHeight: 44, textAlign: "auto", writingDirection: "rtl" },
  arabicSm: { fontSize: 21, lineHeight: 42, textAlign: "auto", writingDirection: "rtl" },
  row: { flexDirection: "row", gap: 8 },
  btn: { borderWidth: 1, borderRadius: 10, minHeight: 46, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: { flexBasis: "47%", flexGrow: 1, borderWidth: 1.5, borderRadius: 12, minHeight: 54, alignItems: "center", justifyContent: "center" },
  wordWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" },
  word: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6, minHeight: 44, justifyContent: "center" },
  chip: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  levelBtn: { flex: 1, borderWidth: 1, borderRadius: 10, minHeight: 40, alignItems: "center", justifyContent: "center" },
});
