// Zakat on wealth: 2.5% of what is held for a lunar year, once it reaches the
// nisab (85 g of gold, or 595 g of silver, at today's price).

export const ZAKAT_KEY = "al_hifz_zakat";
export const GOLD_NISAB_G = 85;
export const SILVER_NISAB_G = 595;
export const RATE = 0.025;

export interface ZakatInput {
  cash: number;
  goldGrams: number;
  goldPrice: number;
  silverGrams: number;
  silverPrice: number;
  trade: number;
  receivables: number;
  debts: number;
  basis: "gold" | "silver";
}

export const EMPTY_ZAKAT: ZakatInput = { cash: 0, goldGrams: 0, goldPrice: 0, silverGrams: 0, silverPrice: 0, trade: 0, receivables: 0, debts: 0, basis: "gold" };

export interface ZakatResult {
  assets: number;
  net: number;
  nisab: number;
  due: boolean;
  zakat: number;
}

const n = (x: number) => (Number.isFinite(x) && x > 0 ? x : 0);

export function computeZakat(z: ZakatInput): ZakatResult {
  const assets = n(z.cash) + n(z.goldGrams) * n(z.goldPrice) + n(z.silverGrams) * n(z.silverPrice) + n(z.trade) + n(z.receivables);
  const net = Math.max(0, assets - n(z.debts));
  const nisab = z.basis === "gold" ? GOLD_NISAB_G * n(z.goldPrice) : SILVER_NISAB_G * n(z.silverPrice);
  const due = nisab > 0 && net >= nisab;
  return { assets, net, nisab, due, zakat: due ? Math.round(net * RATE * 1000) / 1000 : 0 };
}

/** Parses a typed amount: Latin or Arabic-Indic digits, comma or dot decimals, spaces ignored. */
export function parseAmount(s: string): number {
  const latin = s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/٫|,/g, ".").replace(/[\s٬']/g, "");
  const v = parseFloat(latin);
  return Number.isFinite(v) && v > 0 ? v : 0;
}
