import { Rng } from '../../lib/rng';
import { fmtFlex, fmtNum, round } from '../../lib/format';
import type { ErrorTag } from '../tags';
import type { Difficulty, Option, Question, SectionId } from '../types';

export interface Cand {
  value: number;
  tag?: ErrorTag;
}

/**
 * Correct value + distinct distractors (distinct by displayed text), sorted ascending like in the real test.
 * Distractors are used in priority order; if too few are distinct, near-miss values fill up.
 */
export function numericOptions(
  rng: Rng,
  correct: number,
  cands: Cand[],
  fmt: (v: number) => string,
  opts: { step: number; count?: number; allowNegative?: boolean; sort?: boolean },
): { options: Option[]; answer: number } {
  const count = opts.count ?? 4;
  const correctText = fmt(correct);
  const seen = new Set([correctText]);
  const chosen: { text: string; value: number; tag?: ErrorTag }[] = [];
  const add = (v: number, tag?: ErrorTag) => {
    if (chosen.length >= count - 1 || !Number.isFinite(v)) return;
    if (!opts.allowNegative && v < 0) return;
    if (Math.abs(v - correct) < 1e-9) return;
    const t = fmt(v);
    if (seen.has(t)) return;
    seen.add(t);
    chosen.push({ text: t, value: v, tag });
  };
  for (const c of cands) add(c.value, c.tag);
  for (const f of rng.shuffle([1.1, 0.9, 1.2, 0.8, 1.25, 0.75])) add(correct * f, 'calc-slip');
  for (let k = 1; chosen.length < count - 1 && k < 100; k++) {
    add(correct + k * opts.step, 'calc-slip');
    add(correct - k * opts.step, 'calc-slip');
  }
  const all: { text: string; value: number; tag?: ErrorTag }[] = [{ text: correctText, value: correct }, ...chosen];
  const idx = all.map((_, i) => i);
  const order = opts.sort === false ? rng.shuffle(idx) : idx.sort((a, b) => all[a].value - all[b].value);
  return {
    options: order.map((i) => (all[i].tag ? { text: all[i].text, tag: all[i].tag } : { text: all[i].text })),
    answer: order.indexOf(0),
  };
}

/** Text options: correct + distinct distractors, shuffled. */
export function textOptions(
  rng: Rng,
  correct: string,
  distractors: { text: string; tag?: ErrorTag }[],
  count = 4,
  keepOrder?: string[],
): { options: Option[]; answer: number } {
  const seen = new Set([correct]);
  const list: Option[] = [{ text: correct }];
  for (const d of distractors) {
    if (list.length >= count) break;
    if (seen.has(d.text)) continue;
    seen.add(d.text);
    list.push(d.tag ? { text: d.text, tag: d.tag } : { text: d.text });
  }
  let ordered: Option[];
  if (keepOrder) ordered = list.slice().sort((a, b) => keepOrder.indexOf(a.text) - keepOrder.indexOf(b.text));
  else ordered = rng.shuffle(list);
  return { options: ordered, answer: ordered.findIndex((o) => o.text === correct) };
}

export function base(gen: string, section: SectionId, kind: string, seed: number, difficulty: Difficulty) {
  return {
    id: `${gen}:${seed}:${difficulty}`,
    ref: { src: 'gen' as const, gen, seed, difficulty },
    section,
    kind,
    difficulty,
  };
}

/** percent with up to 1 decimal: 0.25 → "25%", 0.123 → "12.3%" */
export function pctFlex(ratio: number, signed = false): string {
  const v = round(ratio * 100, 1);
  const s = `${fmtFlex(v, 1)}%`;
  return signed && v > 0 ? `+${s}` : s;
}

export function money(n: number, decimals?: number, symbol = '€'): string {
  const d = decimals ?? (Math.abs(n - Math.round(n)) > 1e-9 ? 2 : 0);
  const s = fmtNum(Math.abs(n), d);
  return n < 0 ? `−${symbol}${s}` : `${symbol}${s}`;
}

export function isInt(n: number): boolean {
  return Math.abs(n - Math.round(n)) < 1e-9;
}

export function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export function lcm(a: number, b: number): number {
  return (a / gcd(a, b)) * b;
}

export function sum(xs: number[]): number {
  return xs.reduce((s, x) => s + x, 0);
}

/** round to n significant digits */
export function sig(n: number, digits: number): number {
  if (n === 0) return 0;
  const e = Math.floor(Math.log10(Math.abs(n))) - digits + 1;
  return round(Math.round(n / 10 ** e) * 10 ** e, Math.max(0, -e));
}

export type QuestionFactory = (seed: number, difficulty: Difficulty) => Question;
