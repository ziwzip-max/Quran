// Recitation sessions (تسميع): a listener marks the reciter's slips word by word;
// each session is kept with the teacher's name, a grade and notes. Pure helpers.
export const SESSIONS_KEY = "al_hifz_sessions";

export type Slip = "hesitation" | "error";

export interface RecitationSession {
  id: string;
  /** Local day "YYYY-MM-DD". */
  day: string;
  surah: number;
  from: number;
  to: number;
  errors: number;
  hesitations: number;
  /** Verses with at least one slip. */
  weakVerses: number[];
  teacher?: string;
  /** Out of 10. */
  grade?: number;
  notes?: string;
}

/** Cycles a word's mark: none → hesitation → error → none. */
export function nextSlip(cur: Slip | undefined): Slip | undefined {
  return cur === undefined ? "hesitation" : cur === "hesitation" ? "error" : undefined;
}

/** Totals from the marks, keyed "verse:wordIndex". */
export function summarise(marks: Record<string, Slip>): { errors: number; hesitations: number; weakVerses: number[] } {
  let errors = 0;
  let hesitations = 0;
  const weak = new Set<number>();
  for (const [k, m] of Object.entries(marks)) {
    if (m === "error") errors++;
    else hesitations++;
    weak.add(Number(k.split(":")[0]));
  }
  return { errors, hesitations, weakVerses: [...weak].sort((a, b) => a - b) };
}

/** A grade suggestion out of 10: one point per error, half a point per hesitation, per 10 verses. */
export function suggestedGrade(errors: number, hesitations: number, verses: number): number {
  const per10 = (errors + hesitations / 2) * (10 / Math.max(10, verses));
  return Math.max(0, Math.min(10, Math.round(10 - per10)));
}
