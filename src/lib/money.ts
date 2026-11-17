export type Numeric = number | string | { toNumber(): number } | null | undefined;

export function num(value: Numeric): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const cleaned = value.replace(/[\s,]/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  if (typeof value === "object" && typeof value.toNumber === "function") {
    return value.toNumber();
  }
  return 0;
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** 10500 -> "10,500.00" */
export function money(n: Numeric): string {
  return round2(num(n)).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function moneyWithCurrency(n: Numeric, currency = "ETB"): string {
  return `${currency} ${money(n)}`;
}

/** Accepts "10,500.00", " 10500 ", 10500 -> 10500 */
export function parseMoneyInput(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  return round2(num(String(value).replace(/[^\d.-]/g, "")));
}

export function pct(n: Numeric): string {
  const v = round2(num(n));
  return `${v % 1 === 0 ? v.toFixed(0) : v.toFixed(2)}%`;
}
