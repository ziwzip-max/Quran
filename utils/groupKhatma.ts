// A khatma shared among several people: the 30 juz are split into contiguous
// portions, one per person, and the list is shared as text (no server).
export const GROUP_KHATMA_KEY = "al_hifz_group_khatma";

export interface GroupKhatma {
  title: string;
  names: string[];
  /** owner[j] = index in `names` of the person reading juz j+1. */
  owner: number[];
  done: boolean[];
  createdAt: number;
}

/** Splits 30 juz among n people as evenly as possible, in order. */
export function assignJuz(n: number): number[] {
  const k = Math.max(1, Math.min(30, n));
  return Array.from({ length: 30 }, (_, j) => Math.min(k - 1, Math.floor((j * k) / 30)));
}

export function newGroupKhatma(title: string, names: string[], now = Date.now()): GroupKhatma {
  const clean = names.map((x) => x.trim()).filter(Boolean).slice(0, 30);
  return { title: title.trim() || "ختمة جماعية", names: clean, owner: assignJuz(clean.length), done: new Array(30).fill(false), createdAt: now };
}

export function portions(g: GroupKhatma): { name: string; juz: number[] }[] {
  return g.names.map((name, i) => ({ name, juz: g.owner.map((o, j) => (o === i ? j + 1 : 0)).filter(Boolean) }));
}

const range = (js: number[]) => (js.length === 1 ? `${js[0]}` : `${js[0]}–${js[js.length - 1]}`);

export function shareMessage(g: GroupKhatma): string {
  const doneCount = g.done.filter(Boolean).length;
  const lines = portions(g).map((p) => {
    const finished = p.juz.every((j) => g.done[j - 1]);
    return `${finished ? "✅" : "▫️"} ${p.name}: ${p.juz.length === 1 ? "الجزء" : "الأجزاء"} ${range(p.juz)}`;
  });
  return [`📖 ${g.title}`, `تم ${doneCount} من 30 جزءًا`, "", ...lines, "", "تقبّل الله منا ومنكم."].join("\n");
}
