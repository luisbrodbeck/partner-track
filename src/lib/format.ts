/** Number formatting in test style (English: 1,234.5). Used for questions AND explanations. */

export function round(n: number, decimals = 0): number {
  const f = 10 ** decimals;
  const r = Math.round((n + Number.EPSILON * Math.sign(n)) * f) / f;
  return Object.is(r, -0) ? 0 : r;
}

export function fmtNum(n: number, decimals = 0): string {
  const r = round(n, decimals);
  return r.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).replace('-', '−');
}

/** Like fmtNum but drops trailing zeros (1.50 → 1.5, 2.00 → 2). */
export function fmtFlex(n: number, maxDecimals = 2): string {
  const r = round(n, maxDecimals);
  return r.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: maxDecimals }).replace('-', '−');
}

/** ratio 0.125 → "12.5%" */
export function fmtPct(ratio: number, decimals = 1, signed = false): string {
  const v = round(ratio * 100, decimals);
  const s = `${fmtNum(v, decimals)}%`;
  return signed && v > 0 ? `+${s}` : s;
}

/** percentage points: 0.023 → "+2.3 pp" */
export function fmtPp(ratio: number, decimals = 1, signed = true): string {
  const v = round(ratio * 100, decimals);
  const s = `${fmtNum(v, decimals)} pp`;
  return signed && v > 0 ? `+${s}` : s;
}

export function fmtMoney(n: number, symbol = '€', decimals = 0): string {
  const s = fmtNum(Math.abs(n), decimals);
  return n < 0 ? `−${symbol}${s}` : `${symbol}${s}`;
}

/** 360_000_000 → "360 million", 1_250_000_000 → "1.25 billion", 45_000 → "45,000" */
export function fmtBig(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  if (a >= 1e9) return `${sign}${fmtFlex(a / 1e9, 3)} billion`;
  if (a >= 1e6) return `${sign}${fmtFlex(a / 1e6, 3)} million`;
  return `${sign}${fmtFlex(a, 2)}`;
}

export function pctNumber(ratio: number, decimals = 1): number {
  return round(ratio * 100, decimals);
}

/** keep numbers and their units together (no line break in "20 %", "+5 pp", "45 Sek.") */
export function nb(s: string): string {
  return s.replace(/([\d.,]) (?=%|pp\b|Mio|Mrd|Tsd|Sek|Min|Std|h\b|Tage|Stück)/g, '$1 ');
}
