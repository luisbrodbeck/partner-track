import { Rng } from '../../lib/rng';
import { fmtFlex, fmtNum, fmtPct, fmtPp, round } from '../../lib/format';
import type { ErrorTag } from '../tags';
import type { Difficulty, Generator, SingleQuestion, Visual } from '../types';
import { base, gcd, isInt, lcm, money, numericOptions, pctFlex, sum, textOptions } from './util';

const N = 'numerical' as const;
const COUNTRIES = ['Germany', 'France', 'Italy', 'Spain', 'Netherlands', 'Poland', 'Sweden', 'Austria', 'Belgium', 'Denmark'];
const REGIONS = ['North', 'South', 'East', 'West', 'Central'];
const LINES = ['Consumer', 'Business', 'Public sector', 'Online', 'Wholesale', 'Services'];
const BRANDS = ['Aurex', 'Bellmont', 'Corva', 'Dunmore', 'Elara', 'Fenwick'];
const STORES = ['Berlin', 'Munich', 'Hamburg', 'Cologne', 'Frankfurt', 'Leipzig'];
const DEPTS = ['Sales', 'Engineering', 'Operations', 'Marketing', 'Finance', 'Customer service'];
const COMPANIES = ['Altura', 'Brixon', 'Calder', 'Dovetail', 'Everly', 'Fairmont'];

const p1 = (r: number, signed = false) => fmtPct(r, 1, signed);
const signed = (n: number, d = 0) => (n < 0 ? `−${fmtNum(-n, d)}` : fmtNum(n, d));

/* ======================= growth ======================= */

function growthQ(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  const ents = rng.sample(COUNTRIES, 4);
  const y0 = rng.int(2021, 2024);
  const v1: number[] = [];
  const v2: number[] = [];
  for (let k = 0; k < 4; k++) {
    if (d === 1) {
      const a = rng.step(100, 600, 20);
      const g = rng.pick([10, 20, 25, -10, -20, 5, 15, 30, -5]);
      v1.push(a);
      v2.push(round(a * (1 + g / 100), 6));
    } else {
      const a = rng.int(120, 950);
      let g = rng.int(-150, 300) / 1000;
      if (d === 3 && Math.abs(g) < 0.08) g = g < 0 ? -0.12 : 0.14;
      v1.push(a);
      let b = Math.round(a * (1 + g));
      if (b === a) b += 3;
      v2.push(b);
    }
  }
  const i = rng.int(0, 3);
  const T1 = sum(v1);
  const T2 = sum(v2);
  const visual: Visual = {
    kind: 'table',
    title: 'Revenue by country (€ millions)',
    columns: ['Country', String(y0), String(y0 + 1)],
    rows: ents.map((e, k) => [e, fmtNum(v1[k]), fmtNum(v2[k])]),
  };
  const b0 = base('num-growth', N, 'growth', seed, d);
  const j = (i + 1 + rng.int(0, 2)) % 4;
  const g = (k: number) => (v2[k] - v1[k]) / v1[k];

  if (d < 3 || rng.chance(0.5)) {
    if (d === 3) {
      // combined growth of two countries vs. average of their growth rates
      const k2 = j;
      const comb = (v2[i] + v2[k2]) / (v1[i] + v1[k2]) - 1;
      const cands = [
        { value: (g(i) + g(k2)) / 2, tag: 'simple-average' as ErrorTag },
        { value: g(i) + g(k2), tag: 'additive-growth' as ErrorTag },
        { value: T2 / T1 - 1, tag: 'wrong-row' as ErrorTag },
        { value: (v2[i] + v2[k2] - v1[i] - v1[k2]) / (v2[i] + v2[k2]), tag: 'wrong-base' as ErrorTag },
      ];
      const { options, answer } = numericOptions(rng, comb, cands, (v) => p1(v, true), { step: 0.004, allowNegative: true });
      return {
        ...b0,
        type: 'single',
        visual,
        prompt: `By what percentage did the combined revenue of ${ents[i]} and ${ents[k2]} change from ${y0} to ${y0 + 1}?`,
        options,
        answer,
        explanation: `(${fmtNum(v2[i])} + ${fmtNum(v2[k2])}) / (${fmtNum(v1[i])} + ${fmtNum(v1[k2])}) − 1 = ${fmtNum(v2[i] + v2[k2])} / ${fmtNum(v1[i] + v1[k2])} − 1 = ${p1(comb, true)}.`,
        trap: 'Falle: Den Durchschnitt der beiden Wachstumsraten nehmen – das größere Land zählt stärker. Erst Summen bilden, dann Wachstum.',
        defaultTag: 'calc-slip',
        meta: { a1: v1[i], a2: v2[i], b1: v1[k2], b2: v2[k2] },
      };
    }
    const r = g(i);
    const cands = [
      { value: (v2[i] - v1[i]) / v2[i], tag: 'wrong-base' as ErrorTag },
      { value: g(j), tag: 'wrong-row' as ErrorTag },
      { value: (v2[i] - v1[i]) / T1, tag: 'wrong-denominator' as ErrorTag },
      { value: -r, tag: 'sign-error' as ErrorTag },
      { value: T2 / T1 - 1, tag: 'wrong-row' as ErrorTag },
    ];
    const { options, answer } = numericOptions(rng, r, cands, (v) => p1(v, true), { step: 0.004, allowNegative: true });
    return {
      ...b0,
      type: 'single',
      visual,
      prompt: `By what percentage did revenue in ${ents[i]} change from ${y0} to ${y0 + 1}?`,
      options,
      answer,
      explanation: `(${fmtNum(v2[i])} − ${fmtNum(v1[i])}) / ${fmtNum(v1[i])} = ${signed(v2[i] - v1[i])} / ${fmtNum(v1[i])} = ${p1(r, true)}.`,
      trap: `Falle: Durch den Ausgangswert (${y0}) teilen, nicht durch den neuen Wert – und auf das Vorzeichen achten.`,
      defaultTag: 'calc-slip',
      meta: { from: v1[i], to: v2[i] },
    };
  }
  // projection with same growth rate
  const f = v2[i] / v1[i];
  const proj = v2[i] * f;
  const cands = [
    { value: v2[i] + (v2[i] - v1[i]), tag: 'additive-growth' as ErrorTag },
    { value: v2[i] * (v2[j] / v1[j]), tag: 'wrong-row' as ErrorTag },
    { value: v2[i] * f * f, tag: 'calc-slip' as ErrorTag },
    { value: v2[i] * (T2 / T1), tag: 'wrong-row' as ErrorTag },
  ];
  const { options, answer } = numericOptions(rng, Math.round(proj), cands.map((c) => ({ ...c, value: Math.round(c.value) })), (v) => fmtNum(v), { step: 3 });
  return {
    ...b0,
    type: 'single',
    visual,
    prompt: `If revenue in ${ents[i]} grows at the same rate from ${y0 + 1} to ${y0 + 2}, what will it be in ${y0 + 2} (€ millions, rounded)?`,
    options,
    answer,
    explanation: `Wachstumsfaktor ${fmtNum(v2[i])} / ${fmtNum(v1[i])} = ${fmtFlex(f, 4)}. ${fmtNum(v2[i])} × ${fmtFlex(f, 4)} ≈ ${fmtNum(Math.round(proj))}.`,
    trap: 'Falle: Gleiche Wachstums-RATE heißt nicht gleicher absoluter Zuwachs – der Zuwachs wächst mit der Basis.',
    defaultTag: 'calc-slip',
    meta: { from: v1[i], to: v2[i], projection: Math.round(proj) },
  };
}

/* ======================= share of total ======================= */

function shareQ(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  const b0 = base('num-share', N, d === 3 ? 'pp' : 'share', seed, d);
  if (d === 1) {
    const regs = rng.sample(REGIONS, 4);
    const T = rng.pick([200, 400, 500, 800, 1000, 1200]);
    const units = [2, 2, 2, 2];
    for (let k = 0; k < 12; k++) units[rng.int(0, 3)]++;
    const vals = units.map((u) => (T * u * 5) / 100);
    const year = rng.int(2022, 2025);
    const i = rng.int(0, 3);
    const j = (i + 1 + rng.int(0, 2)) % 4;
    const r = vals[i] / T;
    const cands = [
      { value: vals[i] / (T - vals[i]), tag: 'wrong-denominator' as ErrorTag },
      { value: vals[j] / T, tag: 'wrong-row' as ErrorTag },
      { value: vals[i] / (T + vals[i]), tag: 'wrong-denominator' as ErrorTag },
    ];
    const { options, answer } = numericOptions(rng, r, cands, (v) => pctFlex(v), { step: 0.05 });
    return {
      ...b0,
      type: 'single',
      visual: { kind: 'table', title: `Revenue by region, ${year} (€ thousands)`, columns: ['Region', 'Revenue'], rows: regs.map((g, k) => [g, fmtNum(vals[k])]) },
      prompt: `What percentage of total revenue came from the ${regs[i]} region?`,
      options,
      answer,
      explanation: `Gesamt = ${vals.map((v) => fmtNum(v)).join(' + ')} = ${fmtNum(T)}. Anteil = ${fmtNum(vals[i])} / ${fmtNum(T)} = ${pctFlex(r)}.`,
      trap: 'Falle: Der Nenner ist die Summe ALLER Zeilen – nicht „der Rest“ ohne die gefragte Region.',
      defaultTag: 'calc-slip',
      meta: { value: vals[i], total: T },
    };
  }
  const lines = rng.sample(LINES, 5);
  const y0 = rng.int(2021, 2024);
  let v1: number[] = [];
  let v2: number[] = [];
  let i = 0;
  for (let tries = 0; tries < 50; tries++) {
    v1 = lines.map(() => rng.int(80, 900));
    v2 = v1.map((v) => Math.round(v * (1 + rng.int(-200, 350) / 1000)));
    i = rng.int(0, 4);
    const s1 = v1[i] / sum(v1);
    const s2 = v2[i] / sum(v2);
    if (d === 2 || Math.abs(s2 - s1) >= 0.006) break;
  }
  const T1 = sum(v1);
  const T2 = sum(v2);
  const visual: Visual = {
    kind: 'table',
    title: 'Revenue by business line (€ millions)',
    columns: ['Business line', String(y0), String(y0 + 1)],
    rows: lines.map((l, k) => [l, fmtNum(v1[k]), fmtNum(v2[k])]),
  };
  const j = (i + 1 + rng.int(0, 3)) % 5;
  if (d === 2) {
    const late = rng.chance(0.5);
    const [v, T, To, vo, yr]: [number[], number, number, number[], number] = late ? [v2, T2, T1, v1, y0 + 1] : [v1, T1, T2, v2, y0];
    const r = v[i] / T;
    const cands = [
      { value: v[i] / To, tag: 'wrong-row' as ErrorTag },
      { value: v[i] / (T - v[i]), tag: 'wrong-denominator' as ErrorTag },
      { value: vo[i] / T, tag: 'wrong-row' as ErrorTag },
      { value: v[j] / T, tag: 'wrong-row' as ErrorTag },
    ];
    const { options, answer } = numericOptions(rng, r, cands, (x) => p1(x), { step: 0.004 });
    return {
      ...b0,
      type: 'single',
      visual,
      prompt: `What percentage of total ${yr} revenue was generated by the ${lines[i]} line?`,
      options,
      answer,
      explanation: `Gesamt ${yr} = ${fmtNum(T)}. Anteil = ${fmtNum(v[i])} / ${fmtNum(T)} = ${p1(r)}.`,
      trap: 'Falle: Richtiges Jahr! Zähler und Nenner müssen aus derselben Spalte kommen – und der Nenner ist die Summe aller Zeilen.',
      defaultTag: 'calc-slip',
      meta: { value: v[i], total: T, year: yr },
    };
  }
  const s1 = v1[i] / T1;
  const s2 = v2[i] / T2;
  const dpp = s2 - s1;
  const cands = [
    { value: s2 / s1 - 1, tag: 'pp-vs-percent' as ErrorTag },
    { value: v2[i] / v1[i] - 1, tag: 'wrong-metric' as ErrorTag },
    { value: -dpp, tag: 'sign-error' as ErrorTag },
    { value: v2[i] / T1 - s1, tag: 'wrong-denominator' as ErrorTag },
  ];
  const { options, answer } = numericOptions(rng, dpp, cands, (x) => fmtPp(x, 1), { step: 0.002, allowNegative: true });
  return {
    ...b0,
    type: 'single',
    visual,
    prompt: `By how many percentage points did the ${lines[i]} line's share of total revenue change from ${y0} to ${y0 + 1}?`,
    options,
    answer,
    explanation: `Anteil ${y0}: ${fmtNum(v1[i])} / ${fmtNum(T1)} = ${p1(s1)}; ${y0 + 1}: ${fmtNum(v2[i])} / ${fmtNum(T2)} = ${p1(s2)}. Differenz = ${fmtPp(dpp, 1)}.`,
    trap: 'Falle: Gefragt sind Prozentpunkte (Differenz der Anteile) – nicht die prozentuale Veränderung des Anteils oder des Umsatzes.',
    defaultTag: 'calc-slip',
    meta: { a1: v1[i], a2: v2[i], t1: T1, t2: T2 },
  };
}

/* ======================= percentage points (market share) ======================= */

function ppQ(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  const brands = rng.sample(BRANDS, 4);
  const y0 = rng.int(2021, 2024);
  const dec = d === 1 ? 0 : 1;
  let s1: number[] = [];
  let s2: number[] = [];
  for (let tries = 0; tries < 100; tries++) {
    s1 = brands.map(() => (dec ? rng.int(80, 300) / 10 : rng.int(8, 30)));
    s2 = s1.map((s) => {
      let delta = dec ? rng.int(-50, 60) / 10 : rng.int(-5, 6);
      if (Math.abs(delta) < (dec ? 0.8 : 1)) delta = dec ? 1.4 : 2;
      return round(Math.max(3, s + delta), 1);
    });
    const o1 = 100 - sum(s1);
    const o2 = 100 - sum(s2);
    if (o1 >= 5 && o2 >= 5) break;
  }
  const others1 = round(100 - sum(s1), 1);
  const others2 = round(100 - sum(s2), 1);
  const f = (x: number) => `${fmtNum(x, dec)}%`;
  const i = rng.int(0, 3);
  const j = (i + 1 + rng.int(0, 2)) % 4;
  const b0 = base('num-pp', N, 'pp', seed, d);
  const visual: Visual = {
    kind: 'table',
    title: 'Market share by brand (%)',
    columns: ['Brand', String(y0), String(y0 + 1)],
    rows: [...brands.map((b, k) => [b, f(s1[k]), f(s2[k])]), ['Others', f(others1), f(others2)]],
  };
  const a = s1[i];
  const b = s2[i];
  const trap = 'Falle: Prozentpunkte = Differenz zweier Prozentwerte. Prozent = relative Veränderung (Differenz / alter Wert).';
  if (d === 1) {
    const dpp = (b - a) / 100;
    const cands = [
      { value: b / a - 1, tag: 'pp-vs-percent' as ErrorTag },
      { value: (s2[j] - s1[j]) / 100, tag: 'wrong-row' as ErrorTag },
      { value: -dpp, tag: 'sign-error' as ErrorTag },
    ];
    const { options, answer } = numericOptions(rng, dpp, cands, (x) => fmtPp(x, 1), { step: 0.01, allowNegative: true });
    return {
      ...b0,
      type: 'single',
      visual,
      prompt: `By how many percentage points did ${brands[i]}'s market share change from ${y0} to ${y0 + 1}?`,
      options,
      answer,
      explanation: `${f(b)} − ${f(a)} = ${fmtPp(dpp, 1)}. (Relativ wäre das ${p1(b / a - 1, true)} – das ist aber nicht gefragt.)`,
      trap,
      defaultTag: 'pp-vs-percent',
      meta: { s1: a, s2: b },
    };
  }
  if (d === 2) {
    const rel = (b - a) / a;
    const cands = [
      { value: (b - a) / 100, tag: 'pp-vs-percent' as ErrorTag },
      { value: (b - a) / b, tag: 'wrong-base' as ErrorTag },
      { value: (s2[j] - s1[j]) / s1[j], tag: 'wrong-row' as ErrorTag },
      { value: -rel, tag: 'sign-error' as ErrorTag },
    ];
    const { options, answer } = numericOptions(rng, rel, cands, (x) => p1(x, true), { step: 0.004, allowNegative: true });
    return {
      ...b0,
      type: 'single',
      visual,
      prompt: `By what percentage (relative change) did ${brands[i]}'s market share change from ${y0} to ${y0 + 1}?`,
      options,
      answer,
      explanation: `(${fmtNum(b, 1)} − ${fmtNum(a, 1)}) / ${fmtNum(a, 1)} = ${p1(rel, true)}. Die Differenz ${fmtPp((b - a) / 100, 1)} ist NICHT die prozentuale Veränderung.`,
      trap,
      defaultTag: 'pp-vs-percent',
      meta: { s1: a, s2: b },
    };
  }
  const M1 = rng.pick([1.6, 2.0, 2.4, 3.2, 4.0, 5.5]);
  const M2 = round(M1 * (1 + rng.pick([5, 10, 15, 20, 25, -10]) / 100), 2);
  const sales1 = (M1 * a) / 100;
  const sales2 = (M2 * b) / 100;
  const r = sales2 / sales1 - 1;
  const cands = [
    { value: b / a - 1, tag: 'wrong-metric' as ErrorTag },
    { value: M2 / M1 - 1, tag: 'wrong-metric' as ErrorTag },
    { value: b / a - 1 + (M2 / M1 - 1), tag: 'additive-growth' as ErrorTag },
    { value: (b - a) / 100, tag: 'pp-vs-percent' as ErrorTag },
  ];
  const { options, answer } = numericOptions(rng, r, cands, (x) => p1(x, true), { step: 0.004, allowNegative: true });
  return {
    ...b0,
    type: 'single',
    visual: { ...visual, note: `Total market size: €${fmtFlex(M1, 2)}bn in ${y0} and €${fmtFlex(M2, 2)}bn in ${y0 + 1}.` },
    prompt: `By what percentage did ${brands[i]}'s sales change from ${y0} to ${y0 + 1}?`,
    options,
    answer,
    explanation: `Umsatz = Markt × Anteil: ${fmtFlex(M1, 2)} × ${fmtNum(a, 1)} % = ${fmtFlex(sales1 * 1000, 1)} Mio. → ${fmtFlex(M2, 2)} × ${fmtNum(b, 1)} % = ${fmtFlex(sales2 * 1000, 1)} Mio. Veränderung: ${p1(r, true)}.`,
    trap: 'Falle: Anteils- und Marktwachstum nicht addieren – Umsatz = Markt × Anteil, also Faktoren multiplizieren.',
    defaultTag: 'calc-slip',
    meta: { s1: a, s2: b, m1: M1, m2: M2 },
  };
}

/* ======================= margins ======================= */

function marginQ(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  const prods = rng.sample(['Basic', 'Plus', 'Pro', 'Enterprise', 'Starter', 'Premium'], 4);
  let R: number[] = [];
  let C: number[] = [];
  let O: number[] = [];
  const om = (k: number) => (R[k] - C[k] - O[k]) / R[k];
  const gm = (k: number) => (R[k] - C[k]) / R[k];
  const argmax = (f: (k: number) => number) => [0, 1, 2, 3].reduce((m, k) => (f(k) > f(m) ? k : m), 0);
  for (let tries = 0; tries < 200; tries++) {
    R = prods.map(() => rng.step(800, 6000, 10));
    C = R.map((r) => Math.round((r * rng.int(35, 65)) / 1000) * 10);
    O = R.map((r) => Math.round((r * rng.int(10, 30)) / 1000) * 10);
    if (d < 3) break;
    const best = argmax(om);
    const sorted = [0, 1, 2, 3].map(om).sort((x, y) => y - x);
    const absBest = argmax((k) => R[k] - C[k] - O[k]);
    if (sorted[0] - sorted[1] >= 0.01 && absBest !== best && argmax(gm) !== best) break;
  }
  const visual: Visual = {
    kind: 'table',
    title: 'Results by product (€ thousands)',
    columns: ['Product', 'Revenue', 'COGS', 'Operating costs'],
    rows: prods.map((p, k) => [p, fmtNum(R[k]), fmtNum(C[k]), fmtNum(O[k])]),
    note: d === 1 ? 'Gross profit = Revenue − COGS. Operating profit = Gross profit − Operating costs.' : undefined,
  };
  const i = rng.int(0, 3);
  const j = (i + 1 + rng.int(0, 2)) % 4;
  const b0 = base('num-margin', N, 'margin', seed, d);
  if (d === 1) {
    const r = gm(i);
    const cands = [
      { value: (R[i] - C[i]) / C[i], tag: 'markup-vs-margin' as ErrorTag },
      { value: C[i] / R[i], tag: 'wrong-metric' as ErrorTag },
      { value: gm(j), tag: 'wrong-row' as ErrorTag },
      { value: om(i), tag: 'wrong-metric' as ErrorTag },
    ];
    const { options, answer } = numericOptions(rng, r, cands, (x) => p1(x), { step: 0.004 });
    return {
      ...b0,
      type: 'single',
      visual,
      prompt: `What was the gross margin of ${prods[i]}?`,
      options,
      answer,
      explanation: `(${fmtNum(R[i])} − ${fmtNum(C[i])}) / ${fmtNum(R[i])} = ${fmtNum(R[i] - C[i])} / ${fmtNum(R[i])} = ${p1(r)}.`,
      trap: 'Falle: Marge = Gewinn / UMSATZ. Gewinn / Kosten wäre der Aufschlag (Markup).',
      defaultTag: 'calc-slip',
      meta: { R: R[i], C: C[i], O: O[i] },
    };
  }
  if (d === 2) {
    const r = om(i);
    const P = R[i] - C[i] - O[i];
    const cands = [
      { value: gm(i), tag: 'missing-cost' as ErrorTag },
      { value: P / (C[i] + O[i]), tag: 'markup-vs-margin' as ErrorTag },
      { value: P / sum(R), tag: 'wrong-denominator' as ErrorTag },
      { value: om(j), tag: 'wrong-row' as ErrorTag },
    ];
    const { options, answer } = numericOptions(rng, r, cands, (x) => p1(x), { step: 0.004 });
    return {
      ...b0,
      type: 'single',
      visual,
      prompt: `What was the operating margin of ${prods[i]}?`,
      options,
      answer,
      explanation: `(${fmtNum(R[i])} − ${fmtNum(C[i])} − ${fmtNum(O[i])}) / ${fmtNum(R[i])} = ${fmtNum(P)} / ${fmtNum(R[i])} = ${p1(r)}.`,
      trap: 'Falle: Operative Marge zieht COGS UND operative Kosten ab – und teilt durch den Umsatz, nicht durch die Kosten.',
      defaultTag: 'calc-slip',
      meta: { R: R[i], C: C[i], O: O[i] },
    };
  }
  const best = argmax(om);
  const absBest = argmax((k) => R[k] - C[k] - O[k]);
  const gmBest = argmax(gm);
  const distract = prods
    .map((p, k) => ({ text: p, tag: (k === absBest ? 'wrong-metric' : k === gmBest ? 'missing-cost' : 'calc-slip') as ErrorTag }))
    .filter((_, k) => k !== best);
  const { options, answer } = textOptions(rng, prods[best], distract, 4, prods);
  return {
    ...b0,
    type: 'single',
    visual,
    prompt: 'Which product had the highest operating margin?',
    options,
    answer,
    explanation: `Operative Margen: ${prods.map((p, k) => `${p} ${p1(om(k))}`).join(', ')}. Höchster absoluter Gewinn: ${prods[absBest]} – das ist aber nicht die Marge.`,
    trap: 'Falle: Der größte Gewinn in Euro ist nicht automatisch die höchste Marge. Immer Gewinn / Umsatz vergleichen.',
    defaultTag: 'wrong-metric',
    meta: { best: prods[best] },
  };
}

/* ======================= break-even ======================= */

const BE_PRODUCTS = ['subscription box', 'meal kit', 'online course seat', 'e-bike rental', 'coffee machine', 'gym membership'];

function breakevenQ(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  const prod = rng.pick(BE_PRODUCTS);
  const b0 = base('num-be', N, 'breakeven', seed, d);
  let cm = 0;
  let v = 0;
  let F = 0;
  const table = (p: number, vv: number, FF: number): Visual => ({
    kind: 'table',
    title: `Unit economics: ${prod}`,
    columns: ['Item', 'Value'],
    rows: [
      ['Price per unit', money(p)],
      ['Variable cost per unit', money(vv)],
      ['Fixed costs per month', money(FF)],
    ],
  });
  if (d === 1 || d === 2) {
    if (d === 1) {
      cm = rng.pick([5, 8, 10, 12, 15, 20, 25, 30, 40]);
      v = rng.int(4, 80);
      F = cm * rng.step(500, 6000, 100);
    } else {
      cm = rng.pick([7, 9, 11, 12, 13, 14, 16, 18, 22, 24]);
      v = rng.int(6, 90);
      F = rng.step(20000, 150000, 500);
      while (F % cm === 0) F += 500;
    }
    const p = v + cm;
    const be = Math.ceil(F / cm);
    const cands = [
      ...(d === 2 ? [{ value: Math.floor(F / cm), tag: 'rounding' as ErrorTag }] : []),
      { value: Math.ceil(F / p), tag: 'ignored-variable-cost' as ErrorTag },
      { value: Math.ceil(F / v), tag: 'wrong-denominator' as ErrorTag },
      { value: Math.ceil(F / (p + v)), tag: 'sign-error' as ErrorTag },
    ];
    const { options, answer } = numericOptions(rng, be, cands, (x) => fmtNum(x), { step: Math.max(1, Math.round(be / 20)) });
    return {
      ...b0,
      type: 'single',
      visual: table(p, v, F),
      prompt:
        d === 1
          ? 'How many units must be sold per month to break even?'
          : 'What is the minimum number of units that must be sold per month to avoid a loss?',
      options,
      answer,
      explanation: `Break-even = Fixkosten / (Preis − variable Kosten) = ${money(F)} / ${money(cm)} = ${fmtFlex(F / cm, 2)}${d === 2 ? ` → aufrunden auf ${fmtNum(be)}` : ''}.`,
      trap:
        d === 1
          ? 'Falle: Fixkosten nicht durch den Preis teilen – jede Einheit deckt nur den Deckungsbeitrag (Preis − variable Kosten).'
          : 'Falle: Bei „mindestens“ immer AUFrunden – mit der abgerundeten Menge bleibt ein kleiner Verlust.',
      defaultTag: 'calc-slip',
      meta: { p, v, F, answer: be },
    };
  }
  if (rng.chance(0.5)) {
    cm = rng.pick([8, 10, 12, 15, 20, 25]);
    v = rng.int(5, 60);
    const p = v + cm;
    F = cm * rng.step(1000, 5000, 100);
    const T = cm * rng.step(200, 2000, 50);
    const ans = (F + T) / cm;
    const cands = [
      { value: F / cm, tag: 'missing-cost' as ErrorTag },
      { value: Math.ceil((F + T) / p), tag: 'ignored-variable-cost' as ErrorTag },
      { value: T / cm, tag: 'scope-shift' as ErrorTag },
    ];
    const { options, answer } = numericOptions(rng, ans, cands, (x) => fmtNum(x), { step: Math.max(1, Math.round(ans / 20)) });
    return {
      ...b0,
      type: 'single',
      visual: table(p, v, F),
      prompt: `How many units must be sold per month to achieve a monthly profit of ${money(T)}?`,
      options,
      answer,
      explanation: `(Fixkosten + Zielgewinn) / Deckungsbeitrag = (${money(F)} + ${money(T)}) / ${money(cm)} = ${fmtNum(ans)}.`,
      trap: 'Falle: Der Zielgewinn muss wie Fixkosten zusätzlich vom Deckungsbeitrag gedeckt werden.',
      defaultTag: 'calc-slip',
      meta: { p, v, F, T, answer: ans },
    };
  }
  let x = 0;
  let L = 0;
  for (let tries = 0; tries < 100; tries++) {
    cm = rng.pick([15, 20, 24, 25, 30, 36, 40]);
    x = rng.pick([2, 3, 4, 5, 6, 8, 10].filter((y) => y < cm / 2));
    L = lcm(cm, cm - x);
    if (L <= 1500) break;
  }
  v = rng.int(10, 70);
  const p = v + cm;
  const unitF = lcm(L, 100) <= 20000 ? lcm(L, 100) : L;
  F = unitF * Math.max(1, Math.round(rng.int(30000, 150000) / unitF));
  const be0 = F / cm;
  const be1 = F / (cm - x);
  const inc = be1 - be0;
  const cands = [
    { value: be1, tag: 'scope-shift' as ErrorTag },
    { value: Math.round(F / (p - x) - F / p), tag: 'ignored-variable-cost' as ErrorTag },
    { value: Math.round((be0 * x) / cm), tag: 'calc-slip' as ErrorTag },
  ];
  const { options, answer } = numericOptions(rng, inc, cands, (y) => fmtNum(y), { step: Math.max(1, Math.round(inc / 10)) });
  return {
    ...b0,
    type: 'single',
    visual: table(p, v, F),
    prompt: `If the price is cut by ${money(x)} per unit (costs unchanged), by how many units per month does the break-even volume increase?`,
    options,
    answer,
    explanation: `Vorher: ${money(F)} / ${money(cm)} = ${fmtNum(be0)}. Nachher: ${money(F)} / ${money(cm - x)} = ${fmtNum(be1)}. Anstieg: ${fmtNum(inc)} Stück.`,
    trap: 'Falle: Gefragt ist der ANSTIEG, nicht das neue Break-even – und der Deckungsbeitrag sinkt um den vollen Preisnachlass.',
    defaultTag: 'calc-slip',
    meta: { p, v, F, x, answer: inc },
  };
}

/* ======================= weighted average ======================= */

function weightedQ(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  const m = d === 2 ? 4 : 3;
  const stores = rng.sample(STORES, m);
  let n: number[] = [];
  let a: number[] = [];
  for (let tries = 0; tries < 100; tries++) {
    n = stores.map(() => rng.step(400, 3000, 100));
    a = stores.map(() => rng.int(18, 75));
    const w = sum(n.map((x, k) => x * a[k])) / sum(n);
    const s = sum(a) / m;
    if (Math.abs(w - s) >= 0.8) break;
  }
  const S = sum(n.map((x, k) => x * a[k]));
  const Nn = sum(n);
  const visual: Visual = {
    kind: 'table',
    title: 'Store performance, last quarter',
    columns: ['Store', 'Transactions', 'Avg. basket (€)'],
    rows: stores.map((s, k) => [s, fmtNum(n[k]), fmtNum(a[k], 2)]),
  };
  const b0 = base('num-wavg', N, 'weighted', seed, d);
  const simple = sum(a) / m;
  if (d < 3) {
    const w = S / Nn;
    const big = n.indexOf(Math.max(...n));
    const cands = [
      { value: simple, tag: 'simple-average' as ErrorTag },
      { value: (S - n[big] * a[big]) / (Nn - n[big]), tag: 'missing-cost' as ErrorTag },
      { value: w * 1.06, tag: 'calc-slip' as ErrorTag },
    ];
    const { options, answer } = numericOptions(rng, w, cands, (x) => money(round(x, 2), 2), { step: 0.5 });
    return {
      ...b0,
      type: 'single',
      visual,
      prompt: 'What was the average basket value across all transactions of these stores?',
      options,
      answer,
      explanation: `Gesamtumsatz / Gesamttransaktionen = ${money(S)} / ${fmtNum(Nn)} = ${money(round(w, 2), 2)}. Der einfache Schnitt (${money(round(simple, 2), 2)}) ignoriert die Gewichte.`,
      trap: 'Falle: Durchschnitt der Durchschnitte – Filialen mit mehr Transaktionen müssen stärker zählen.',
      defaultTag: 'calc-slip',
      meta: { n: n, a: a },
    };
  }
  // reverse: required basket value for a new store
  let nD = 0;
  let X = 0;
  let aD = NaN;
  for (let tries = 0; tries < 400; tries++) {
    nD = rng.step(500, 2000, 100);
    X = Math.round(S / Nn) + rng.int(-6, 8);
    const req = (X * (Nn + nD) - S) / nD;
    if (isInt(req * 100) && req >= 15 && req <= 140) {
      aD = req;
      break;
    }
  }
  if (Number.isNaN(aD)) {
    // guaranteed fallback: choose aD, set nD so that it fits
    nD = Nn;
    X = Math.round(S / Nn) + 4;
    aD = (X * (Nn + nD) - S) / nD;
  }
  const Ntot = Nn + nD;
  const cands = [
    { value: (m + 1) * X - sum(a), tag: 'simple-average' as ErrorTag },
    { value: X, tag: 'scope-shift' as ErrorTag },
    { value: (X * Ntot - S) / Ntot, tag: 'wrong-denominator' as ErrorTag },
  ];
  const { options, answer } = numericOptions(rng, aD, cands, (x) => money(round(x, 2), 2), { step: 1 });
  return {
    ...b0,
    type: 'single',
    visual,
    prompt: `A new store will add ${fmtNum(nD)} transactions. What average basket value must it achieve for the average across all transactions of the four stores to be exactly ${money(X)}?`,
    options,
    answer,
    explanation: `Ziel-Umsatz ${money(X)} × ${fmtNum(Ntot)} = ${money(X * Ntot)}. Bisher ${money(S)} → fehlen ${money(X * Ntot - S)} / ${fmtNum(nD)} = ${money(round(aD, 2), 2)}.`,
    trap: 'Falle: Mit einfachen Durchschnitten rechnen. Immer über Summen gehen: Ziel-Gesamtumsatz minus Ist-Umsatz.',
    defaultTag: 'calc-slip',
    meta: { n: n, a: a, nD, X, answer: aD },
  };
}

/* ======================= currencies ======================= */

const SUBS: { name: string; code: string; sym: string; dec: number }[] = [
  { name: 'United States', code: 'USD', sym: '$', dec: 2 },
  { name: 'United Kingdom', code: 'GBP', sym: '£', dec: 2 },
  { name: 'Switzerland', code: 'CHF', sym: 'CHF ', dec: 2 },
  { name: 'Sweden', code: 'SEK', sym: 'SEK ', dec: 1 },
  { name: 'Poland', code: 'PLN', sym: 'PLN ', dec: 2 },
  { name: 'Japan', code: 'JPY', sym: '¥', dec: 0 },
];
function rateFor(rng: Rng, code: string): number {
  switch (code) {
    case 'USD':
      return rng.int(108, 116) / 100;
    case 'GBP':
      return rng.int(84, 88) / 100;
    case 'CHF':
      return rng.int(92, 97) / 100;
    case 'SEK':
      return rng.int(112, 118) / 10;
    case 'PLN':
      return rng.int(420, 440) / 100;
    default:
      return rng.int(158, 172);
  }
}

function currencyQ(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  const b0 = base('num-fx', N, 'currency', seed, d);
  const pool = d === 3 ? SUBS : SUBS.filter((s) => s.code !== 'JPY');
  let subs = rng.sample(pool, 4);
  if (d === 3 && !subs.some((s) => s.code === 'JPY' || s.code === 'SEK')) subs[0] = SUBS[5];
  subs = subs.slice();
  const rates = subs.map((s) => rateFor(rng, s.code));
  const unit = d === 2 ? 'thousands' : 'millions';
  let local: number[] = [];
  for (let tries = 0; tries < 200; tries++) {
    local = subs.map((s, k) => {
      const eur = d === 2 ? rng.int(1500, 40000) : rng.int(20, 400);
      return round(eur * rates[k], s.code === 'JPY' ? 0 : 1);
    });
    if (d < 3) break;
    const eurV = local.map((l, k) => l / rates[k]);
    const best = eurV.indexOf(Math.max(...eurV));
    const sorted = eurV.slice().sort((x, y) => y - x);
    const localBest = local.indexOf(Math.max(...local));
    if (localBest !== best && sorted[0] / sorted[1] >= 1.04) break;
  }
  const visual: Visual = {
    kind: 'table',
    title: `Subsidiary revenue (local currency, ${unit})`,
    columns: ['Subsidiary', 'Revenue', '€1 ='],
    rows: subs.map((s, k) => [s.name, `${s.sym}${fmtNum(local[k], s.code === 'JPY' ? 0 : 1)}`, `${s.sym}${fmtNum(rates[k], s.dec)}`]),
  };
  const i = rng.int(0, 3);
  if (d === 1) {
    const eur = local[i] / rates[i];
    const cands = [
      { value: local[i] * rates[i], tag: 'inverse-rate' as ErrorTag },
      { value: local[i], tag: 'scope-shift' as ErrorTag },
      { value: eur * 1.1, tag: 'calc-slip' as ErrorTag },
    ];
    const { options, answer } = numericOptions(rng, eur, cands, (x) => `€${fmtNum(x, 1)}m`, { step: 1 });
    return {
      ...b0,
      type: 'single',
      visual,
      prompt: `What was the revenue of the ${subs[i].name} subsidiary in € millions?`,
      options,
      answer,
      explanation: `In Euro: ${subs[i].sym}${fmtNum(local[i], 1)}m / ${fmtNum(rates[i], subs[i].dec)} = €${fmtNum(eur, 1)}m.`,
      trap: 'Falle: Bei „€1 = x Fremdwährung“ wird in Euro umgerechnet, indem man durch x TEILT. Multiplizieren rechnet in die Gegenrichtung.',
      defaultTag: 'inverse-rate',
      meta: { local: local[i], rate: rates[i] },
    };
  }
  if (d === 2) {
    const eurM = local[i] / rates[i] / 1000;
    const cands = [
      { value: (local[i] * rates[i]) / 1000, tag: 'inverse-rate' as ErrorTag },
      { value: local[i] / rates[i], tag: 'unit-error' as ErrorTag },
      { value: local[i] / 1000, tag: 'scope-shift' as ErrorTag },
    ];
    const { options, answer } = numericOptions(rng, eurM, cands, (x) => `€${fmtNum(x, 2)}m`, { step: 0.05 });
    return {
      ...b0,
      type: 'single',
      visual,
      prompt: `What was the revenue of the ${subs[i].name} subsidiary in € millions?`,
      options,
      answer,
      explanation: `${subs[i].sym}${fmtNum(local[i], 1)} Tsd. / ${fmtNum(rates[i], subs[i].dec)} = €${fmtNum(eurM * 1000, 1)} Tsd. = €${fmtNum(eurM, 2)}m.`,
      trap: 'Falle: Zwei Schritte – Währung (durch den Kurs teilen) UND Einheit (Tausend → Millionen: durch 1,000).',
      defaultTag: 'unit-error',
      meta: { local: local[i], rate: rates[i] },
    };
  }
  const eurV = local.map((l, k) => l / rates[k]);
  const best = eurV.indexOf(Math.max(...eurV));
  const localBest = local.indexOf(Math.max(...local));
  const distract = subs
    .map((s, k) => ({ text: s.name, tag: (k === localBest ? 'wrong-metric' : 'calc-slip') as ErrorTag }))
    .filter((_, k) => k !== best);
  const { options, answer } = textOptions(rng, subs[best].name, distract, 4, subs.map((s) => s.name));
  return {
    ...b0,
    type: 'single',
    visual,
    prompt: 'Which subsidiary had the highest revenue in euros?',
    options,
    answer,
    explanation: `In € Mio.: ${subs.map((s, k) => `${s.name} ${fmtNum(eurV[k], 1)}`).join(', ')}.`,
    trap: 'Falle: Die größte Zahl in Landeswährung (z. B. Yen oder Kronen) ist nicht der größte Euro-Betrag – erst umrechnen.',
    defaultTag: 'wrong-metric',
    meta: { best: subs[best].name },
  };
}

/* ======================= ratios & per-unit ======================= */

function ratioQ(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  const b0 = base('num-ratio', N, 'ratio', seed, d);
  if (d === 1) {
    const depts = rng.sample(DEPTS, 4);
    const [p, q] = rng.pick([[3, 2], [4, 3], [5, 2], [5, 3], [2, 1], [3, 1], [7, 4], [5, 4], [8, 5], [7, 3]]);
    const k = rng.int(4, 25);
    const hc = [p * k, q * k, rng.int(2, 12) * k, rng.int(2, 12) * k];
    const total = sum(hc);
    const r = (a: number, b: number) => {
      const g = gcd(a, b);
      return `${a / g} : ${b / g}`;
    };
    const correct = r(hc[0], hc[1]);
    const { options, answer } = textOptions(rng, correct, [
      { text: r(hc[1], hc[0]), tag: 'reversed-ratio' },
      { text: r(hc[0], hc[2]), tag: 'wrong-row' },
      { text: r(hc[0], total), tag: 'wrong-denominator' },
      { text: r(hc[0] + 5, hc[1]), tag: 'calc-slip' },
    ]);
    return {
      ...b0,
      type: 'single',
      visual: { kind: 'table', title: 'Headcount by department', columns: ['Department', 'Employees'], rows: depts.map((x, n) => [x, fmtNum(hc[n])]) },
      prompt: `What is the ratio of ${depts[0]} employees to ${depts[1]} employees?`,
      options,
      answer,
      explanation: `${fmtNum(hc[0])} : ${fmtNum(hc[1])} – beide durch ${gcd(hc[0], hc[1])} teilen → ${correct}.`,
      trap: 'Falle: Reihenfolge! „A to B“ heißt A zuerst. Prüfe: Ist die erste Zahl die größere, wenn A größer ist?',
      defaultTag: 'calc-slip',
      meta: { a: hc[0], b: hc[1] },
    };
  }
  const comps = rng.sample(COMPANIES, 4);
  const rpe = comps.map(() => rng.step(90, 400, 5));
  const E = comps.map(() => rng.step(200, 5000, 20));
  const R = E.map((e, k) => round((e * rpe[k]) / 1000, 1));
  const visual: Visual = {
    kind: 'table',
    title: 'Company figures, last year',
    columns: ['Company', 'Revenue (€ millions)', 'Employees'],
    rows: comps.map((c, k) => [c, fmtNum(R[k], 1), fmtNum(E[k])]),
  };
  const i = rng.int(0, 3);
  const j = (i + 1 + rng.int(0, 2)) % 4;
  if (d === 2) {
    const val = rpe[i] * 1000;
    const cands = [
      { value: val * 10, tag: 'unit-error' as ErrorTag },
      { value: val / 10, tag: 'unit-error' as ErrorTag },
      { value: rpe[j] * 1000, tag: 'wrong-row' as ErrorTag },
      { value: val * 100, tag: 'unit-error' as ErrorTag },
    ];
    const { options, answer } = numericOptions(rng, val, cands, (x) => money(x), { step: 5000 });
    return {
      ...b0,
      type: 'single',
      visual,
      prompt: `What was ${comps[i]}'s revenue per employee?`,
      options,
      answer,
      explanation: `€${fmtNum(R[i], 1)} Mio. / ${fmtNum(E[i])} = €${fmtNum(R[i] * 1e6)} / ${fmtNum(E[i])} = ${money(val)}.`,
      trap: 'Falle: Einheit „€ millions“ im Spaltenkopf – erst in Euro umrechnen (× 1,000,000), dann teilen.',
      defaultTag: 'unit-error',
      meta: { R: R[i], E: E[i] },
    };
  }
  // employees needed at another company's productivity
  let need = (R[i] * 1000) / rpe[j];
  for (let tries = 0; tries < 50 && !isInt(need); tries++) {
    rpe[j] = rng.step(90, 400, 5);
    R[j] = round((E[j] * rpe[j]) / 1000, 1);
    need = (R[i] * 1000) / rpe[j];
  }
  if (!isInt(need)) {
    rpe[j] = rpe[i];
    R[j] = round((E[j] * rpe[j]) / 1000, 1);
    need = E[i];
  }
  visual.rows = comps.map((c, k) => [c, fmtNum(R[k], 1), fmtNum(E[k])]);
  const cands = [
    { value: Math.round((E[i] * rpe[j]) / rpe[i]), tag: 'reversed-ratio' as ErrorTag },
    { value: E[j], tag: 'wrong-row' as ErrorTag },
    { value: E[i], tag: 'scope-shift' as ErrorTag },
  ];
  const { options, answer } = numericOptions(rng, need, cands, (x) => fmtNum(x), { step: Math.max(1, Math.round(need / 15)) });
  return {
    ...b0,
    type: 'single',
    visual,
    prompt: `If ${comps[i]} had the same revenue per employee as ${comps[j]}, how many employees would it need for its current revenue?`,
    options,
    answer,
    explanation: `${comps[j]}: €${fmtNum(R[j], 1)} Mio. / ${fmtNum(E[j])} = ${money(rpe[j] * 1000)} pro Kopf. ${comps[i]}: €${fmtNum(R[i] * 1e6)} / ${money(rpe[j] * 1000)} = ${fmtNum(need)}.`,
    trap: 'Falle: Verhältnis falsch herum ansetzen. Benötigte Köpfe = Umsatz / Umsatz pro Kopf.',
    defaultTag: 'calc-slip',
    meta: { Ri: R[i], Rj: R[j], Ej: E[j], answer: need },
  };
}

/* ======================= compound / index ======================= */

function indexQ(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  const b0 = base('num-index', N, 'compound', seed, d);
  const y0 = rng.int(2020, 2022);
  const years = d === 1 ? 2 : 3;
  const ch = Array.from({ length: years }, () => {
    const c = d === 1 ? rng.pick([4, 5, 6, 8, 10, 12]) : rng.pick([-6, -4, -3, 3, 4, 5, 6, 8, 10]);
    return c;
  });
  if (d > 1 && ch.every((c) => c > 0)) ch[rng.int(0, years - 1)] = -rng.pick([3, 4, 5]);
  const P = rng.step(200, 2000, 50);
  const factor = ch.reduce((f, c) => f * (1 + c / 100), 1);
  const visual: Visual = {
    kind: 'table',
    title: 'Average annual price change',
    columns: ['Year', 'Change'],
    rows: ch.map((c, k) => [String(y0 + k), `${c > 0 ? '+' : c < 0 ? '−' : ''}${Math.abs(c)}%`]),
  };
  const fText = ch.map((c) => fmtFlex(1 + c / 100, 2)).join(' × ');
  if (d < 3) {
    const end = P * factor;
    const additive = P * (1 + sum(ch) / 100);
    const cands = [
      { value: additive, tag: 'additive-growth' as ErrorTag },
      { value: P * ch.slice(0, -1).reduce((f, c) => f * (1 + c / 100), 1), tag: 'missing-cost' as ErrorTag },
      { value: P * ch.reduce((f, c) => f * (1 + Math.abs(c) / 100), 1), tag: 'sign-error' as ErrorTag },
    ];
    const { options, answer } = numericOptions(rng, end, cands, (x) => money(round(x, 2), 2), { step: 2 });
    return {
      ...b0,
      type: 'single',
      visual,
      prompt: `A machine cost ${money(P)} at the start of ${y0}. Assuming its price followed the changes shown, what did it cost at the end of ${y0 + years - 1}?`,
      options,
      answer,
      explanation: `${money(P)} × ${fText} = ${money(round(end, 2), 2)}. Einfach addiert (${sum(ch)} %) käme ${money(round(additive, 2), 2)} heraus – falsch.`,
      trap: 'Falle: Prozentänderungen nicht addieren – jede Änderung wirkt auf den bereits veränderten Preis.',
      defaultTag: 'calc-slip',
      meta: { P, changes: ch, answer: end },
    };
  }
  const back = 1 / factor - 1;
  const cands = [
    { value: -(factor - 1), tag: 'wrong-base' as ErrorTag },
    { value: -sum(ch) / 100, tag: 'additive-growth' as ErrorTag },
    { value: factor - 1, tag: 'sign-error' as ErrorTag },
  ];
  const { options, answer } = numericOptions(rng, back, cands, (x) => p1(x, true), { step: 0.004, allowNegative: true });
  return {
    ...b0,
    type: 'single',
    visual,
    prompt: `By what percentage would prices have to change in ${y0 + years} to return exactly to their level at the start of ${y0}?`,
    options,
    answer,
    explanation: `Gesamtfaktor ${fText} = ${fmtFlex(factor, 4)}. Zurück: 1 / ${fmtFlex(factor, 4)} − 1 = ${p1(back, true)}.`,
    trap: 'Falle: Der Rückweg ist kleiner als der Hinweg (+25 % wird durch −20 % ausgeglichen), weil die Basis größer ist.',
    defaultTag: 'calc-slip',
    meta: { changes: ch, answer: back },
  };
}

/* ======================= chart reading ======================= */

function chartQ(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  const b0 = base('num-chart', N, 'chart', seed, d);
  const [A, B] = rng.sample(['Hardware', 'Software', 'Services', 'Licences', 'Support'], 2);
  const Q = ['Q1', 'Q2', 'Q3', 'Q4'];
  let a: number[] = [];
  let b: number[] = [];
  const tot = () => a.map((x, k) => x + b[k]);
  const uniqueMax = (xs: number[], gap: number) => {
    const s = xs.slice().sort((x, y) => y - x);
    return s[0] - s[1] >= gap;
  };
  for (let tries = 0; tries < 300; tries++) {
    a = Q.map(() => rng.int(20, 95));
    b = Q.map(() => rng.int(20, 95));
    if (d === 1 && uniqueMax(tot(), 3) && tot().indexOf(Math.max(...tot())) !== a.indexOf(Math.max(...a))) break;
    if (d === 2) {
      const diff = b.map((x, k) => x - a[k]);
      if (diff.filter((x) => x > 0).length >= 2 && uniqueMax(diff, 2) && diff.indexOf(Math.max(...diff)) !== b.indexOf(Math.max(...b))) break;
    }
    if (d === 3 && Math.abs(tot()[3] - tot()[0]) >= 8) break;
  }
  const visual: Visual = {
    kind: 'bars',
    title: 'Revenue by quarter (€ millions)',
    categories: Q,
    series: [
      { name: A, values: a },
      { name: B, values: b },
    ],
  };
  if (d === 1) {
    const t = tot();
    const best = t.indexOf(Math.max(...t));
    const aBest = a.indexOf(Math.max(...a));
    const { options, answer } = textOptions(
      rng,
      Q[best],
      Q.filter((_, k) => k !== best).map((q) => ({ text: q, tag: (q === Q[aBest] ? 'wrong-row' : 'calc-slip') as ErrorTag })),
      4,
      Q,
    );
    return {
      ...b0,
      type: 'single',
      visual,
      prompt: `In which quarter was the combined revenue of ${A} and ${B} the highest?`,
      options,
      answer,
      explanation: `Summen: ${Q.map((q, k) => `${q} ${t[k]}`).join(', ')} → ${Q[best]}.`,
      trap: `Falle: Nicht nur die höchste Einzelsäule anschauen (${A} ist in ${Q[aBest]} am höchsten) – gefragt ist die Summe.`,
      defaultTag: 'calc-slip',
      meta: { a, b },
    };
  }
  if (d === 2) {
    const diff = b.map((x, k) => x - a[k]);
    const best = diff.indexOf(Math.max(...diff));
    const bBest = b.indexOf(Math.max(...b));
    const { options, answer } = textOptions(
      rng,
      Q[best],
      Q.filter((_, k) => k !== best).map((q) => ({ text: q, tag: (q === Q[bBest] ? 'wrong-metric' : 'calc-slip') as ErrorTag })),
      4,
      Q,
    );
    return {
      ...b0,
      type: 'single',
      visual,
      prompt: `In which quarter did ${B}'s revenue exceed ${A}'s by the largest amount?`,
      options,
      answer,
      explanation: `${B} − ${A}: ${Q.map((q, k) => `${q} ${diff[k] > 0 ? '+' : ''}${diff[k]}`).join(', ')} → ${Q[best]}.`,
      trap: `Falle: Die höchste ${B}-Säule (${Q[bBest]}) ist nicht automatisch der größte Abstand.`,
      defaultTag: 'calc-slip',
      meta: { a, b },
    };
  }
  const t = tot();
  const r = (t[3] - t[0]) / t[0];
  const cands = [
    { value: (t[3] - t[0]) / t[3], tag: 'wrong-base' as ErrorTag },
    { value: (a[3] - a[0]) / a[0], tag: 'wrong-row' as ErrorTag },
    { value: (b[3] - b[0]) / b[0], tag: 'wrong-row' as ErrorTag },
    { value: ((a[3] - a[0]) / a[0] + (b[3] - b[0]) / b[0]) / 2, tag: 'simple-average' as ErrorTag },
  ];
  const { options, answer } = numericOptions(rng, r, cands, (x) => p1(x, true), { step: 0.004, allowNegative: true });
  return {
    ...b0,
    type: 'single',
    visual,
    prompt: `By what percentage did total revenue (${A} + ${B}) change from Q1 to Q4?`,
    options,
    answer,
    explanation: `Q1: ${a[0]} + ${b[0]} = ${t[0]}; Q4: ${a[3]} + ${b[3]} = ${t[3]}. (${t[3]} − ${t[0]}) / ${t[0]} = ${p1(r, true)}.`,
    trap: 'Falle: Erst Summen bilden, dann das Wachstum – nicht die Wachstumsraten der Einzelprodukte mitteln.',
    defaultTag: 'calc-slip',
    meta: { a, b },
  };
}

export const NUMERICAL_GENERATORS: Generator[] = [
  { id: 'num-growth', section: N, kind: 'growth', weight: 3, difficulties: [1, 2, 3], generate: growthQ },
  { id: 'num-share', section: N, kind: 'share', weight: 3, difficulties: [1, 2, 3], generate: shareQ },
  { id: 'num-pp', section: N, kind: 'pp', weight: 3, difficulties: [1, 2, 3], generate: ppQ },
  { id: 'num-margin', section: N, kind: 'margin', weight: 3, difficulties: [1, 2, 3], generate: marginQ },
  { id: 'num-be', section: N, kind: 'breakeven', weight: 2, difficulties: [1, 2, 3], generate: breakevenQ },
  { id: 'num-wavg', section: N, kind: 'weighted', weight: 2, difficulties: [1, 2, 3], generate: weightedQ },
  { id: 'num-fx', section: N, kind: 'currency', weight: 2, difficulties: [1, 2, 3], generate: currencyQ },
  { id: 'num-ratio', section: N, kind: 'ratio', weight: 2, difficulties: [1, 2, 3], generate: ratioQ },
  { id: 'num-index', section: N, kind: 'compound', weight: 2, difficulties: [1, 2, 3], generate: indexQ },
  { id: 'num-chart', section: N, kind: 'chart', weight: 2, difficulties: [1, 2, 3], generate: chartQ },
];
