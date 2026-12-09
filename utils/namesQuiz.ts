// "Which name means…?" question over the 99 Names: indexes into NAMES_OF_ALLAH.
import { NAMES_OF_ALLAH } from "@/constants/themesIndex";

export interface NamesQuestion {
  answer: number;
  choices: number[];
}

/** Names whose short meanings are close: never offered together as answer and distractor. */
const CLOSE: number[][] = [
  [14, 34, 81], [32, 98], [53, 54, 68, 69], [1, 2, 82], [3, 76, 83], [36, 77], [28, 29, 85],
  [49, 59], [64, 87], [48, 65], [95, 96], [7, 38, 43, 50], [16, 42], [19, 31], [62, 95],
];
const close = (a: number, b: number) => CLOSE.some((g) => g.includes(a) && g.includes(b));

export function namesQuestion(rand: () => number = Math.random): NamesQuestion {
  const n = NAMES_OF_ALLAH.length;
  // Skip the first name (اللَّهُ): its meaning would give itself away.
  const answer = 1 + Math.floor(rand() * (n - 1));
  const picks = new Set([answer]);
  while (picks.size < 4) {
    const c = 1 + Math.floor(rand() * (n - 1));
    if (!close(c, answer)) picks.add(c);
  }
  const choices = [...picks].sort(() => rand() - 0.5);
  return { answer, choices };
}
