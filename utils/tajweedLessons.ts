// Tajweed lessons: one lesson per rule, with real examples taken from the
// Quran text (Juz Amma first, the shortest surahs people know best) and a
// small "which rule is coloured?" quiz.
import { SURAHS } from "@/constants/quranData";
import { TAJWEED_RULES, parseTajweed, type TajweedRule, type TajweedSegment } from "@/utils/tajweed";

export const TAJWEED_LEARNT_KEY = "al_hifz_tajweed_learnt";

/** Teaching order: from what is heard in every verse to the rarer rules. */
export const LESSON_ORDER: TajweedRule[] = [
  "hamzat_wasl", "lam_shamsiyya", "madd_normal", "qalqala", "ghunna",
  "ikhfa", "iqlab", "idgham_ghunna", "idgham_bila_ghunna", "madd_munfasil", "madd_lazim",
];

export interface RuleExample {
  surah: number;
  verse: number;
  segments: TajweedSegment[];
}

const SEARCH_ORDER = [...Array.from({ length: 37 }, (_, i) => 78 + i), ...Array.from({ length: 77 }, (_, i) => i + 1)];

/** First verses (short surahs first) where the rule occurs; only the given rule keeps its colour. */
export function ruleExamples(rule: TajweedRule, n = 3): RuleExample[] {
  const out: RuleExample[] = [];
  for (const s of SEARCH_ORDER) {
    for (const v of SURAHS[s - 1].verses) {
      if (v.text.length > 160) continue;
      const segs = parseTajweed(v.text);
      if (!segs.some((g) => g.rule === rule)) continue;
      out.push({ surah: s, verse: v.number, segments: segs.map((g) => ({ text: g.text, rule: g.rule === rule ? rule : null })) });
      if (out.length >= n) return out;
    }
  }
  return out;
}

export interface RuleQuestion {
  example: RuleExample;
  answer: TajweedRule;
  choices: TajweedRule[];
}

/** A quiz question: one coloured passage and four rule names. `rand` is injectable for tests. */
export function ruleQuestion(rand: () => number = Math.random): RuleQuestion {
  const answer = LESSON_ORDER[Math.floor(rand() * LESSON_ORDER.length)];
  const pool = ruleExamples(answer, 8);
  const example = pool[Math.floor(rand() * pool.length)];
  const others = LESSON_ORDER.filter((r) => r !== answer).sort(() => rand() - 0.5).slice(0, 3);
  const choices = [answer, ...others].sort(() => rand() - 0.5);
  return { example, answer, choices };
}

export const ruleLabel = (r: TajweedRule) => TAJWEED_RULES[r].label;
