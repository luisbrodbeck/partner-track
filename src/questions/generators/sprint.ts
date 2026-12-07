import { Rng } from '../../lib/rng';
import { fmtBig, fmtFlex, fmtNum, round } from '../../lib/format';
import type { Difficulty, Generator, SingleQuestion } from '../types';
import { base, isInt, money, numericOptions, pctFlex, sig, textOptions } from './util';

const S = 'sprint' as const;

/* ---------- % of a number ---------- */

const SINGLE: Record<string, [string, number]> = {
  '0.5': ['die Hälfte von 1 %', 200],
  '2.5': ['ein Viertel von 10 %', 40],
  '5': ['die Hälfte von 10 %', 20],
  '10': ['ein Zehntel', 10],
  '12.5': ['ein Achtel', 8],
  '20': ['ein Fünftel', 5],
  '25': ['ein Viertel', 4],
  '50': ['die Hälfte', 2],
};
const DECOMP: Record<string, number[]> = {
  '15': [10, 5],
  '30': [10, 10, 10],
  '35': [25, 10],
  '40': [50, -10],
  '45': [50, -5],
  '55': [50, 5],
  '65': [50, 10, 5],
  '75': [50, 25],
  '12': [10, 1, 1],
  '7.5': [5, 2.5],
  '120': [100, 20],
  '17.5': [10, 5, 2.5],
  '37.5': [25, 12.5],
  '62.5': [50, 12.5],
  '115': [100, 10, 5],
  '135': [100, 25, 10],
  '4.5': [5, -0.5],
};

export function pctExplain(p: number, n: number): string {
  const r = (p * n) / 100;
  const key = fmtFlex(p, 1);
  if (SINGLE[key]) {
    const [word, div] = SINGLE[key];
    return `${key} % = ${word}: ${fmtNum(n)} / ${div} = ${fmtFlex(r, 2)}.`;
  }
  const comps = DECOMP[key] ?? [p];
  const groups: { c: number; k: number }[] = [];
  for (const c of comps) {
    const g = groups.find((x) => x.c === c);
    if (g) g.k++;
    else groups.push({ c, k: 1 });
  }
  const part = (f: (a: number) => string) =>
    groups
      .map((g, i) => {
        const sign = g.c < 0 ? ' − ' : i ? ' + ' : '';
        const a = f(Math.abs(g.c));
        return sign + (g.k > 1 ? `${g.k} × ${a}` : a);
      })
      .join('');
  return `${key} % = ${part((a) => `${fmtFlex(a, 1)} %`)} → ${part((a) => fmtFlex((a * n) / 100, 2))} = ${fmtFlex(r, 2)}.`;
}

function pctOf(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  const P = { 1: [5, 10, 20, 25, 30, 40, 50, 75], 2: [15, 35, 45, 55, 65, 12, 2.5, 7.5, 120], 3: [12.5, 17.5, 37.5, 62.5, 115, 135, 4.5, 0.5] }[d];
  const p = rng.pick(P);
  const [lo, hi, st] = d === 1 ? [40, 960, 20] : d === 2 ? [80, 2400, 40] : [160, 4800, 80];
  let n = rng.step(lo, hi, st);
  for (let i = 0; i < 300 && !isInt((p * n) / 100); i++) n = rng.step(lo, hi, st);
  if (!isInt((p * n) / 100)) n = 400 * rng.int(1, 10);
  const r = round((p * n) / 100, 6);
  const cands =
    p < 100
      ? [
          { value: r * 10, tag: 'unit-error' as const },
          { value: r / 10, tag: 'unit-error' as const },
          { value: n - r, tag: 'wrong-metric' as const },
          { value: ((p + 5) * n) / 100, tag: 'calc-slip' as const },
        ]
      : [
          { value: ((p - 100) * n) / 100, tag: 'wrong-metric' as const },
          { value: r * 10, tag: 'unit-error' as const },
          { value: r / 10, tag: 'unit-error' as const },
        ];
  const { options, answer } = numericOptions(rng, r, cands, (v) => fmtFlex(v, 2), { step: d === 1 ? 5 : 10 });
  return {
    ...base('mm-pct', S, 'mm-pct', seed, d),
    type: 'single',
    prompt: `What is ${fmtFlex(p, 1)}% of ${fmtNum(n)}?`,
    options,
    answer,
    explanation: pctExplain(p, n),
    trap: 'Falle: Komma-Fehler. Prüfe erst 10 % (= ein Zehntel) – das gibt dir die Größenordnung.',
    defaultTag: 'calc-slip',
    meta: { p, n, result: r },
  };
}

/* ---------- growth rate ---------- */

const NOUNS = ['Revenue', 'Costs', 'Headcount', 'Orders', 'Active users', 'Sales'];

function growth(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  const G = {
    1: [10, 20, 25, 50, -10, -20, -25, -50, 5, 100],
    2: [15, 12.5, 30, 35, 40, 8, 60, -15, -12.5, -30, -40, -5, 150],
    3: [6, 18, 24, 45, 75, 200, -35, -6, -45, 250, -80, 17.5, -2.5],
  }[d];
  const g = rng.pick(G);
  const [lo, hi, st] = d === 1 ? [20, 800, 20] : d === 2 ? [40, 1200, 40] : [80, 2000, 40];
  let a = rng.step(lo, hi, st);
  for (let i = 0; i < 300 && !isInt((a * g) / 100); i++) a = rng.step(lo, hi, st);
  if (!isInt((a * g) / 100)) a = 400;
  const b = round(a * (1 + g / 100), 6);
  const r = (b - a) / a;
  const noun = rng.pick(NOUNS);
  const cands = [
    { value: (b - a) / b, tag: 'wrong-base' as const },
    { value: -r, tag: 'sign-error' as const },
    { value: b / a, tag: 'wrong-metric' as const },
    { value: (b - a) / 100, tag: 'wrong-metric' as const },
  ];
  const { options, answer } = numericOptions(rng, r, cands, (v) => pctFlex(v, true), { step: 0.05, allowNegative: true });
  const diff = b - a;
  return {
    ...base('mm-growth', S, 'growth', seed, d),
    type: 'single',
    prompt: `${noun} ${g > 0 ? 'rise' : 'fall'} from ${fmtNum(a)} to ${fmtNum(b)}. What is the percentage change?`,
    options,
    answer,
    explanation: `(${fmtNum(b)} − ${fmtNum(a)}) / ${fmtNum(a)} = ${diff < 0 ? '−' : ''}${fmtNum(Math.abs(diff))} / ${fmtNum(a)} = ${pctFlex(r, true)}.`,
    trap:
      g >= 100
        ? 'Falle: Verdoppeln = +100 %, Verdreifachen = +200 %. Das Verhältnis neu/alt ist nicht die Veränderung.'
        : 'Falle: Immer durch den ALTEN Wert teilen. Von 80 auf 100 sind +25 %, von 100 auf 80 aber −20 %.',
    defaultTag: 'calc-slip',
    meta: { from: a, to: b },
  };
}

/* ---------- fractions ↔ percent ---------- */

const FRACS: Record<Difficulty, [number, number][]> = {
  1: [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 10], [3, 10], [7, 10], [1, 20], [1, 8]],
  2: [[3, 8], [5, 8], [7, 8], [1, 3], [2, 3], [1, 6], [5, 6], [1, 12], [3, 20], [9, 20], [1, 16], [3, 40]],
  3: [[1, 7], [2, 7], [3, 7], [1, 9], [2, 9], [4, 9], [1, 11], [5, 12], [7, 12], [3, 16], [5, 16], [1, 15], [4, 15]],
};
const ALL_FRACS = [...FRACS[1], ...FRACS[2], ...FRACS[3], [1, 3] as [number, number]];

export function pctText(v: number): string {
  return `${isInt(v * 100) ? fmtFlex(v, 2) : fmtNum(v, 1)}%`;
}

function fractions(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  const [n, den] = rng.pick(FRACS[d]);
  const v = (n / den) * 100;
  const reverse = d > 1 && rng.chance(0.45);
  const b = base('mm-frac', S, 'mm-frac', seed, d);
  const explanation = `${n}/${den} = ${n} ÷ ${den} = ${pctText(v)}.${n > 1 ? ` Über 1/${den} = ${pctText(100 / den)}: × ${n}.` : ''}`;
  const trap = 'Falle: Brüche mit Nenner 7, 8, 9, 12 und 16 auswendig kennen – das spart im Test Sekunden.';
  if (!reverse) {
    const cands = [
      { value: Number(`${n}${den}`), tag: 'calc-slip' as const },
      { value: v * 10, tag: 'unit-error' as const },
      { value: v / 10, tag: 'unit-error' as const },
      { value: (den / n) * 100, tag: 'reversed-ratio' as const },
      { value: (n / (den + 1)) * 100, tag: 'calc-slip' as const },
    ].filter((c) => c.value <= 400);
    const { options, answer } = numericOptions(rng, v, cands, pctText, { step: 1 });
    return { ...b, type: 'single', prompt: `Express ${n}/${den} as a percentage.`, options, answer, explanation, trap, defaultTag: 'calc-slip', meta: { n, den } };
  }
  // reverse: which fraction ≈ x%
  const near = ALL_FRACS.filter(([a, c]) => Math.abs((a / c) * 100 - v) >= 1.5 && !(a === n && c === den))
    .sort((x, y) => Math.abs((x[0] / x[1]) * 100 - v) - Math.abs((y[0] / y[1]) * 100 - v))
    .slice(0, 6);
  const picks = rng.shuffle(near.slice(0, 5)).slice(0, 3);
  const exact = isInt(v * 100);
  const { options, answer } = textOptions(rng, `${n}/${den}`, picks.map(([a, c]) => ({ text: `${a}/${c}`, tag: 'calc-slip' as const })));
  return {
    ...b,
    type: 'single',
    prompt: exact ? `Which fraction equals ${pctText(v)}?` : `Which fraction is closest to ${pctText(v)}?`,
    options,
    answer,
    explanation,
    trap,
    defaultTag: 'calc-slip',
    meta: { n, den },
  };
}

/* ---------- big-number multiplication ---------- */

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup = (e: number) => (e < 0 ? "⁻" : "") + String(Math.abs(e)).split("").map((c) => SUP[Number(c)]).join("");
function sci(x: number): [number, number] {
  const e = Math.floor(Math.log10(x) + 1e-9);
  return [round(x / 10 ** e, 6), e];
}

function multiply(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  let a: number, b: number, prompt: string;
  if (d === 1) {
    a = rng.int(2, 9) * 10 ** rng.int(2, 3);
    b = rng.int(2, 6) * 10 ** rng.int(1, 3);
    prompt = `${fmtBig(a)} × ${fmtBig(b)} = ?`;
  } else if (d === 2) {
    a = rng.pick([1.2, 1.5, 2.4, 3.5, 4.5, 2.5, 1.8, 3.2]) * 10 ** rng.pick([3, 6]);
    b = rng.pick([150, 250, 40, 1200, 3000, 35, 450, 60]);
    prompt = `${fmtBig(a)} × ${fmtBig(b)} = ?`;
  } else {
    const p = rng.pick([0.6, 1.5, 3.5, 0.25, 2.4, 0.8, 4.5]);
    b = rng.pick([4.5e9, 12e6, 80e6, 2.5e9, 360e6, 1.6e9, 24e6]);
    a = p / 100;
    prompt = `What is ${fmtFlex(p, 2)}% of ${fmtBig(b)}?`;
  }
  const prod = round(a * b, 6);
  const cands = [
    { value: prod * 10, tag: 'unit-error' as const },
    { value: prod / 10, tag: 'unit-error' as const },
    { value: prod * 1000, tag: 'unit-error' as const },
    { value: prod / 1000, tag: 'unit-error' as const },
  ];
  const picked = rng.shuffle(cands).slice(0, 2);
  const slip = { value: prod * rng.pick([1.5, 0.5, 2]), tag: 'calc-slip' as const };
  const { options, answer } = numericOptions(rng, prod, [...picked, slip, ...cands], fmtBig, { step: prod / 10 });
  const [ma, ea] = sci(a);
  const [mb, eb] = sci(b);
  const [mp, ep] = sci(prod);
  return {
    ...base('mm-mult', S, 'mm-mult', seed, d),
    type: 'single',
    prompt,
    options,
    answer,
    explanation:
      d === 3
        ? `${fmtFlex(a * 100, 2)} % = ${fmtFlex(a, 4)}. ${fmtFlex(ma, 3)}×10${sup(ea)} × ${fmtFlex(mb, 3)}×10${sup(eb)} = ${fmtFlex(mp, 3)}×10${sup(ep)} = ${fmtBig(prod)}.`
        : `Ziffern und Nullen trennen: ${fmtFlex(ma, 3)}×10${sup(ea)} × ${fmtFlex(mb, 3)}×10${sup(eb)} = ${fmtFlex(mp, 3)}×10${sup(ep)} = ${fmtBig(prod)}.`,
    trap: 'Falle: Englisch „billion“ = deutsche Milliarde (10⁹). Erst Ziffern multiplizieren, dann Nullen zählen.',
    defaultTag: 'unit-error',
    meta: { a, b, result: prod },
  };
}

/* ---------- division ---------- */

function divide(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  let a: number, dv: number, q: number, prompt: string, isMoney = false;
  if (d === 1) {
    q = rng.int(12, 95);
    dv = rng.pick([20, 25, 40, 50, 60, 80, 120, 150]);
    a = q * dv;
    prompt = `${fmtNum(a)} ÷ ${fmtNum(dv)} = ?`;
  } else if (d === 2) {
    dv = rng.pick([1200, 2500, 400, 15000, 600, 3500]);
    q = rng.int(2, 60) * 10 ** rng.int(0, 2);
    a = q * dv;
    prompt = `${fmtBig(a)} ÷ ${fmtNum(dv)} = ?`;
  } else {
    isMoney = true;
    let tries = 0;
    do {
      a = rng.pick([1.2, 3.6, 4.8, 2.4, 7.2, 0.9, 5.4]) * 1e9;
      dv = rng.pick([12000, 45000, 30000, 16000, 60000, 8000, 24000, 18000]);
      q = a / dv;
      tries++;
    } while ((!isInt(q / 1000) || q < 20000 || q > 400000) && tries < 200);
    if (!isInt(q / 1000) || q < 20000 || q > 400000) {
      a = 3.6e9;
      dv = 45000;
      q = 80000;
    }
    prompt = `A company has revenue of €${fmtBig(a)} and ${fmtNum(dv)} employees. What is the revenue per employee?`;
  }
  const fmt = isMoney ? (v: number) => `€${fmtBig(v)}` : (v: number) => fmtBig(v);
  const cands = [
    { value: q * 10, tag: 'unit-error' as const },
    { value: q / 10, tag: 'unit-error' as const },
    { value: q * 100, tag: 'unit-error' as const },
    { value: q * 1.2, tag: 'calc-slip' as const },
  ];
  const { options, answer } = numericOptions(rng, q, cands, fmt, { step: Math.max(1, q / 10) });
  return {
    ...base('mm-div', S, 'mm-div', seed, d),
    type: 'single',
    prompt,
    options,
    answer,
    explanation: `${fmtBig(a)} ÷ ${fmtNum(dv)} = ${fmtBig(q)} (Probe: ${fmtBig(q)} × ${fmtNum(dv)} = ${fmtBig(a)}).`,
    trap: 'Falle: Bei großen Zahlen Nullen kürzen (Zähler und Nenner gleich viele) und mit der Probe-Multiplikation absichern.',
    defaultTag: 'unit-error',
    meta: { a, dv, result: q },
  };
}

/* ---------- estimation ---------- */

function estimate(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  let exact: number, prompt: string, quick: string;
  if (d === 1) {
    let a = rng.int(110, 990);
    if (a % 10 === 0) a += 7;
    let b = rng.int(11, 99);
    if (b % 10 === 0) b += 3;
    exact = a * b;
    prompt = `Estimate: ${fmtNum(a)} × ${fmtNum(b)} ≈ ?`;
    const qa = sig(a, a < 300 ? 2 : 1);
    const qb = sig(b, 1);
    quick = `${fmtNum(qa)} × ${fmtNum(qb)} = ${fmtNum(qa * qb)}`;
  } else if (d === 2) {
    const a = rng.int(1100, 9900);
    const b = rng.pick([0.48, 0.52, 0.24, 0.26, 0.19, 0.21, 0.31, 0.33, 0.12]);
    exact = a / b;
    prompt = `Estimate: ${fmtNum(a)} ÷ ${fmtFlex(b, 2)} ≈ ?`;
    const qa = sig(a, 1);
    const qb = sig(b, 1);
    quick = `${fmtNum(qa)} ÷ ${fmtFlex(qb, 2)} = ${fmtNum(qa / qb)}`;
  } else {
    const p = rng.pick([19.6, 24.7, 9.8, 33.1, 51.2, 4.9, 15.2]);
    const n = rng.int(1100, 9900) * 1000;
    exact = (p / 100) * n;
    prompt = `Estimate: ${fmtFlex(p, 1)}% of ${fmtNum(n)} ≈ ?`;
    const qp = p === 33.1 ? '1/3' : `${fmtNum(sig(p, 1))} %`;
    const qv = p === 33.1 ? n / 3 : (sig(p, 1) / 100) * sig(n, 2);
    quick = `${qp} von ${fmtNum(p === 33.1 ? n : sig(n, 2))} ≈ ${fmtNum(sig(qv, 2))}`;
  }
  const E = sig(exact, 2);
  const fmt = (v: number) => `≈ ${fmtNum(sig(v, 2))}`;
  const cands = [
    { value: E * 10, tag: 'unit-error' as const },
    { value: E / 10, tag: 'unit-error' as const },
    { value: E * 1.6, tag: 'calc-slip' as const },
    { value: E / 1.6, tag: 'calc-slip' as const },
  ];
  const { options, answer } = numericOptions(rng, E, rng.shuffle(cands), fmt, { step: E / 2 });
  return {
    ...base('mm-est', S, 'mm-est', seed, d),
    type: 'single',
    prompt,
    options,
    answer,
    explanation: `Überschlag: ${quick}. Exakt: ${fmtNum(exact, exact < 100 ? 1 : 0)} → ${fmt(E)}.`,
    trap: 'Falle: Zu genau rechnen kostet Zeit. Liegen die Optionen weit auseinander, reicht die Größenordnung.',
    defaultTag: 'calc-slip',
    meta: { exact },
  };
}

/* ---------- reverse percentage ---------- */

const ITEMS = ['jacket', 'laptop', 'flight', 'bike', 'sofa', 'subscription'];

function reverse(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  let o: number, f: number, g: number, prompt: string, factorText: string;
  if (d === 1) {
    g = rng.pick([10, 20, 25, 50]);
    o = rng.step(40, 400, 20);
    f = round(o * (1 + g / 100), 6);
    prompt = `After a ${g}% price increase, a product costs ${money(f)}. What was the original price?`;
    factorText = fmtFlex(1 + g / 100, 2);
  } else if (d === 2) {
    g = -rng.pick([10, 20, 25, 40, 15]);
    o = rng.step(40, 600, 20);
    f = round(o * (1 + g / 100), 6);
    prompt = `After a ${-g}% discount, a ${rng.pick(ITEMS)} costs ${money(f)}. What was the original price?`;
    factorText = fmtFlex(1 + g / 100, 2);
  } else {
    g = rng.pick([19, 20, 7]);
    o = g === 20 ? rng.step(40, 900, 5) : rng.step(100, 1500, 100);
    f = round(o * (1 + g / 100), 6);
    prompt = `A price including ${g}% VAT is ${money(f)}. What is the price before VAT?`;
    factorText = fmtFlex(1 + g / 100, 2);
  }
  const cands = [
    { value: f * (1 - g / 100), tag: 'wrong-base' as const },
    { value: f - g, tag: 'calc-slip' as const },
    { value: f * (1 + g / 100), tag: 'sign-error' as const },
  ];
  const { options, answer } = numericOptions(rng, o, cands, (v) => money(round(v, 2)), { step: 5 });
  return {
    ...base('mm-rev', S, 'mm-reverse', seed, d),
    type: 'single',
    prompt,
    options,
    answer,
    explanation: `Ursprungswert = ${money(f)} / ${factorText} = ${money(o)}. (Probe: ${money(o)} × ${factorText} = ${money(f)}.)`,
    trap: `Falle: ${Math.abs(g)} % vom neuen Preis ${g > 0 ? 'abziehen' : 'aufschlagen'} führt nicht zurück – die Prozentbasis war der ursprüngliche Preis.`,
    defaultTag: 'wrong-base',
    meta: { original: o, final: f, g },
  };
}

/* ---------- compound changes ---------- */

function compound(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  const b0 = base('mm-comp', S, 'compound', seed, d);
  if (d === 1 || d === 2) {
    let a: number, b: number, prompt: string;
    if (d === 1) {
      a = rng.pick([10, 20, 30, 50, 15]);
      b = rng.pick([10, 20, 5, 25]);
      prompt = `Costs rise by ${a}% in year 1 and by ${b}% in year 2. What is the total increase over both years?`;
    } else {
      [a, b] = rng.pick([[20, -20], [50, -50], [10, -10], [25, -20], [50, -20], [20, -25], [40, -30], [30, -20], [100, -50], [60, -25]]);
      if (rng.chance(0.5)) [a, b] = [b, a];
      const w = (x: number) => (x > 0 ? `rises by ${x}%` : `falls by ${-x}%`);
      prompt = `A share price ${w(a)} and then ${w(b)}. What is the overall change?`;
    }
    const total = (1 + a / 100) * (1 + b / 100) - 1;
    const cands = [
      { value: (a + b) / 100, tag: 'additive-growth' as const },
      { value: (a + b) / 200, tag: 'simple-average' as const },
      { value: (a * b) / 10000, tag: 'calc-slip' as const },
    ];
    const { options, answer } = numericOptions(rng, total, cands, (v) => pctFlex(v, true), { step: 0.01, allowNegative: true });
    return {
      ...b0,
      type: 'single',
      prompt,
      options,
      answer,
      explanation: `${fmtFlex(1 + a / 100, 2)} × ${fmtFlex(1 + b / 100, 2)} = ${fmtFlex(1 + total, 4)} → ${pctFlex(total, true)}.`,
      trap: 'Falle: Prozentsätze nicht addieren. +20 % und danach −20 % ergeben −4 %, nicht 0 %.',
      defaultTag: 'additive-growth',
      meta: { a, b, result: total },
    };
  }
  const variant = rng.int(0, 2);
  if (variant === 0) {
    const g = rng.pick([10, 20, 5, 30]);
    const total = (1 + g / 100) ** 3 - 1;
    const cands = [
      { value: (3 * g) / 100, tag: 'additive-growth' as const },
      { value: (1 + g / 100) ** 2 - 1, tag: 'missing-cost' as const },
      { value: (4 * g) / 100, tag: 'calc-slip' as const },
    ];
    const { options, answer } = numericOptions(rng, total, cands, (v) => pctFlex(v, true), { step: 0.01 });
    return {
      ...b0,
      type: 'single',
      prompt: `Revenue grows by ${g}% per year for three years. What is the total growth?`,
      options,
      answer,
      explanation: `${fmtFlex(1 + g / 100, 2)}³ = ${fmtFlex((1 + g / 100) ** 3, 4)} → ${pctFlex(total, true)}. Zinseszins!`,
      trap: `Falle: 3 × ${g} % = ${3 * g} % ignoriert den Zinseszins – jedes Jahr wächst auf der größeren Basis.`,
      defaultTag: 'additive-growth',
      meta: { g, result: total },
    };
  }
  if (variant === 1) {
    const r = rng.pick([6, 8, 9, 12, 4, 18, 24]);
    const exact = Math.log(2) / Math.log(1 + r / 100);
    const yrs = Math.round(exact);
    const cands = [
      { value: Math.round(100 / r), tag: 'additive-growth' as const },
      { value: yrs * 2, tag: 'calc-slip' as const },
      { value: Math.max(1, Math.round(yrs / 2)), tag: 'calc-slip' as const },
      { value: yrs + Math.max(3, Math.round(yrs * 0.5)), tag: 'calc-slip' as const },
    ].filter((c) => Math.abs(c.value - yrs) / yrs >= 0.25);
    const { options, answer } = numericOptions(rng, yrs, cands, (v) => `≈ ${Math.round(v)} years`, { step: Math.max(2, Math.round(yrs * 0.4)) });
    return {
      ...b0,
      type: 'single',
      prompt: `At ${r}% annual growth, roughly how many years does it take for revenue to double?`,
      options,
      answer,
      explanation: `72er-Regel: 72 / ${r} ≈ ${fmtFlex(72 / r, 1)} Jahre (exakt ${fmtFlex(exact, 1)}).`,
      trap: `Falle: 100 / ${r} rechnet ohne Zinseszins – die Verdopplung kommt schneller.`,
      defaultTag: 'additive-growth',
      meta: { r, exact },
    };
  }
  const [total, g] = rng.pick([[21, 10], [44, 20], [69, 30], [125, 50], [96, 40], [12.36, 6]] as [number, number][]);
  const cands = [
    { value: total / 200, tag: 'additive-growth' as const },
    { value: total / 100, tag: 'wrong-metric' as const },
    { value: (g + 5) / 100, tag: 'calc-slip' as const },
  ];
  const { options, answer } = numericOptions(rng, g / 100, cands, (v) => pctFlex(v, false), { step: 0.02 });
  return {
    ...b0,
    type: 'single',
    prompt: `Revenue grew by ${fmtFlex(total, 2)}% over two years at a constant annual rate. What was the annual growth rate?`,
    options,
    answer,
    explanation: `√${fmtFlex(1 + total / 100, 4)} = ${fmtFlex(1 + g / 100, 2)} → ${g} % pro Jahr. Probe: ${fmtFlex(1 + g / 100, 2)}² = ${fmtFlex(1 + total / 100, 4)}.`,
    trap: `Falle: ${fmtFlex(total, 2)} % / 2 ist zu hoch – wegen Zinseszins liegt die Jahresrate darunter.`,
    defaultTag: 'additive-growth',
    meta: { total, g },
  };
}

export const SPRINT_GENERATORS: Generator[] = [
  { id: 'mm-pct', section: S, kind: 'mm-pct', weight: 3, difficulties: [1, 2, 3], generate: pctOf },
  { id: 'mm-growth', section: S, kind: 'growth', weight: 3, difficulties: [1, 2, 3], generate: growth },
  { id: 'mm-frac', section: S, kind: 'mm-frac', weight: 2, difficulties: [1, 2, 3], generate: fractions },
  { id: 'mm-mult', section: S, kind: 'mm-mult', weight: 2, difficulties: [1, 2, 3], generate: multiply },
  { id: 'mm-div', section: S, kind: 'mm-div', weight: 2, difficulties: [1, 2, 3], generate: divide },
  { id: 'mm-est', section: S, kind: 'mm-est', weight: 2, difficulties: [1, 2, 3], generate: estimate },
  { id: 'mm-rev', section: S, kind: 'mm-reverse', weight: 2, difficulties: [1, 2, 3], generate: reverse },
  { id: 'mm-comp', section: S, kind: 'compound', weight: 2, difficulties: [1, 2, 3], generate: compound },
];
