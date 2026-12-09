/** Writes a number in Latin digits (default) or Arabic-Indic digits (٠–٩). */
export function fmtDigits(n: number | string, arabic: boolean): string {
  const s = String(n);
  return arabic ? s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]) : s;
}
