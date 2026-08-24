export type CurrencyCode =
  | "USD" | "EUR" | "GBP" | "INR" | "AED" | "SAR" | "JPY" | "AUD" | "CAD" | "SGD";

export const CURRENCIES: Record<CurrencyCode, { symbol: string; label: string; locale: string }> = {
  USD: { symbol: "$", label: "US Dollar", locale: "en-US" },
  EUR: { symbol: "€", label: "Euro", locale: "de-DE" },
  GBP: { symbol: "£", label: "British Pound", locale: "en-GB" },
  INR: { symbol: "₹", label: "Indian Rupee", locale: "en-IN" },
  AED: { symbol: "د.إ", label: "UAE Dirham", locale: "en-AE" },
  SAR: { symbol: "﷼", label: "Saudi Riyal", locale: "en-SA" },
  JPY: { symbol: "¥", label: "Japanese Yen", locale: "ja-JP" },
  AUD: { symbol: "A$", label: "Australian Dollar", locale: "en-AU" },
  CAD: { symbol: "C$", label: "Canadian Dollar", locale: "en-CA" },
  SGD: { symbol: "S$", label: "Singapore Dollar", locale: "en-SG" },
};

export function formatMoney(value: number, code: CurrencyCode, opts: { sign?: boolean; compact?: boolean } = {}) {
  const c = CURRENCIES[code];
  const abs = Math.abs(value);
  const formatted = new Intl.NumberFormat(c.locale, {
    minimumFractionDigits: code === "JPY" ? 0 : 2,
    maximumFractionDigits: code === "JPY" ? 0 : 2,
    notation: opts.compact && abs >= 10000 ? "compact" : "standard",
  }).format(abs);
  const prefix = opts.sign ? (value < 0 ? "-" : "+") : value < 0 ? "-" : "";
  return `${prefix}${c.symbol}${formatted}`;
}
