import { Rng } from '../../lib/rng';
import { fmtFlex, fmtNum, round } from '../../lib/format';
import type { ErrorTag } from '../tags';
import type { Difficulty, Generator, MultiQuestion, SingleQuestion } from '../types';
import { base, numericOptions, sum } from './util';

const D = 'data' as const;

const SETS = [
  { ctx: 'Deal sizes of the last {n} contracts signed by a sales team (€ thousands):', lo: 20, hi: 60, out: [240, 600], noun: 'deal size' },
  { ctx: 'Hours needed to resolve the last {n} customer complaints:', lo: 2, hi: 30, out: [120, 300], noun: 'resolution time' },
  { ctx: 'Monthly spend of {n} randomly selected corporate clients (€ thousands):', lo: 10, hi: 45, out: [180, 420], noun: 'monthly spend' },
  { ctx: 'Delivery times of the last {n} orders (days):', lo: 2, hi: 14, out: [45, 90], noun: 'delivery time' },
  { ctx: 'Annual salaries in a small team (€ thousands):', lo: 45, hi: 85, out: [350, 600], noun: 'salary' },
];

function median(xs: number[]): number {
  const s = xs.slice().sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const mean = (xs: number[]) => sum(xs) / xs.length;

function medianQ(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  const set = rng.pick(SETS);
  const n = d === 1 ? 7 : d === 2 ? 8 : 9;
  const typical = new Set<number>();
  while (typical.size < n - 1) typical.add(rng.int(set.lo, set.hi));
  const outlier = rng.int(set.out[0], set.out[1]);
  let vals = rng.shuffle([...typical, outlier]);
  const sorted = vals.slice().sort((a, b) => a - b);
  const med = median(vals);
  const avg = mean(vals);
  // make sure the unsorted middle element is not accidentally the median
  if (n % 2 === 1 && vals[(n - 1) / 2] === med) {
    const k = (n - 1) / 2;
    [vals[k], vals[0]] = [vals[0], vals[k]];
    vals = vals.slice();
  }
  const f = (x: number) => fmtFlex(x, 1);
  const b0 = base('data-median', D, 'median', seed, d);
  const context = set.ctx.replace('{n}', String(n));
  const visual = { kind: 'list' as const, items: vals.map((v) => fmtNum(v)) };
  if (d < 3) {
    const cands: { value: number; tag: ErrorTag }[] =
      d === 1
        ? [
            { value: avg, tag: 'mean-vs-median' },
            { value: vals[(n - 1) / 2], tag: 'calc-slip' },
            { value: mean([...typical]), tag: 'wrong-metric' },
          ]
        : [
            { value: sorted[n / 2 - 1], tag: 'calc-slip' },
            { value: sorted[n / 2], tag: 'calc-slip' },
            { value: avg, tag: 'mean-vs-median' },
          ];
    const { options, answer } = numericOptions(rng, med, cands, f, { step: 1 });
    return {
      ...b0,
      type: 'single',
      context,
      visual,
      prompt: `What is the median ${set.noun}?`,
      options,
      answer,
      explanation:
        d === 1
          ? `Sortiert: ${sorted.join(', ')}. Der mittlere (4.) Wert ist ${f(med)}. Der Mittelwert (${f(avg)}) wird vom Ausreißer ${outlier} nach oben gezogen.`
          : `Sortiert: ${sorted.join(', ')}. Gerade Anzahl → Mittel der beiden mittleren Werte: (${sorted[n / 2 - 1]} + ${sorted[n / 2]}) / 2 = ${f(med)}.`,
      trap: 'Falle: Den Median nur aus der SORTIERTEN Liste ablesen – und bei gerader Anzahl die beiden mittleren Werte mitteln.',
      defaultTag: 'mean-vs-median',
      meta: { values: vals, median: med },
    };
  }
  const rest = vals.filter((v) => v !== outlier);
  const drop = avg - mean(rest);
  const cands = [
    { value: outlier / n, tag: 'calc-slip' as ErrorTag },
    { value: outlier / (n - 1), tag: 'wrong-denominator' as ErrorTag },
    { value: med - median(rest), tag: 'mean-vs-median' as ErrorTag },
  ];
  const { options, answer } = numericOptions(rng, drop, cands, f, { step: 1 });
  return {
    ...b0,
    type: 'single',
    context,
    visual,
    prompt: `If the largest value is removed, by how much does the mean ${set.noun} decrease?`,
    options,
    answer,
    explanation: `Mittelwert mit allen ${n} Werten: ${f(avg)}; ohne ${outlier}: ${f(mean(rest))}. Differenz: ${f(drop)}. Der Median bewegt sich kaum (${f(med)} → ${f(median(rest))}).`,
    trap: 'Falle: Ein einzelner Ausreißer verschiebt den Mittelwert stark, den Median kaum – bei schiefen Daten daher den Median berichten.',
    defaultTag: 'mean-vs-median',
    meta: { values: vals, answer: drop },
  };
}

/* ============ "select all statements the chart supports" ============ */

const CONTEXTS = [
  { metric: 'sign-ups', s: ['App', 'Website'] },
  { metric: 'orders', s: ['Online', 'In-store'] },
  { metric: 'support tickets', s: ['Email', 'Phone'] },
  { metric: 'leads', s: ['Paid ads', 'Referrals'] },
];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May'];

interface Stmt {
  text: string;
  truth: boolean;
  why: string;
}

function statementsQ(seed: number, d: Difficulty): MultiQuestion {
  const rng = new Rng(seed);
  const ctx = rng.pick(CONTEXTS);
  const m = d === 3 ? 5 : 4;
  const M = MONTHS.slice(0, m);
  const [n1, n2] = rng.chance(0.5) ? ctx.s : [ctx.s[1], ctx.s[0]];
  let pickedStmts: Stmt[] = [];
  let a: number[] = [];
  let b: number[] = [];
  for (let attempt = 0; attempt < 200; attempt++) {
    a = M.map(() => rng.step(100, 900, 10));
    b = M.map(() => rng.step(100, 900, 10));
    if (rng.chance(0.4)) b = a.map((x) => Math.max(60, x - rng.step(20, 200, 10)));
    const tot = a.map((x, k) => x + b[k]);
    const all: Stmt[] = [];
    // A: every month greater
    const gtEvery = a.every((x, k) => x > b[k]);
    const firstFail = a.findIndex((x, k) => x <= b[k]);
    all.push({
      text: `${n1} had more ${ctx.metric} than ${n2} in every month.`,
      truth: gtEvery,
      why: gtEvery ? `${n1} liegt in jedem Monat vorn.` : `Nicht im ${M[firstFail]} (${a[firstFail]} vs. ${b[firstFail]}).`,
    });
    // B: total increased every month
    const inc = tot.every((x, k) => k === 0 || x > tot[k - 1]);
    all.push({
      text: `Total ${ctx.metric} (both channels) increased every month.`,
      truth: inc,
      why: `Summen: ${tot.join(', ')}${inc ? ' – stetig steigend.' : ' – nicht jeden Monat höher.'}`,
    });
    // C: more than double
    const [s, v] = rng.chance(0.5) ? [n1, a] : [n2, b];
    const ratio = v[m - 1] / v[0];
    if (Math.abs(ratio - 2) > 0.15) {
      all.push({
        text: `${s} ${ctx.metric} in ${M[m - 1]} were more than double those in ${M[0]}.`,
        truth: ratio > 2,
        why: `${v[m - 1]} vs. 2 × ${v[0]} = ${2 * v[0]} → ${ratio > 2 ? 'ja' : 'nein'}.`,
      });
    }
    // D: largest month-on-month increase
    const incs = a.slice(1).map((x, k) => x - a[k]);
    const sortedInc = incs.slice().sort((x, y) => y - x);
    if (sortedInc[0] > 0 && sortedInc[0] - sortedInc[1] >= 20) {
      const best = incs.indexOf(sortedInc[0]);
      const claim = rng.chance(0.5) ? best : (best + 1 + rng.int(0, incs.length - 2)) % incs.length;
      all.push({
        text: `${n1}'s largest month-on-month increase was from ${M[claim]} to ${M[claim + 1]}.`,
        truth: claim === best,
        why: `Größter Anstieg bei ${n1}: ${M[best]}→${M[best + 1]} (+${incs[best]}).`,
      });
    }
    // E: share above p%
    const k = rng.int(0, m - 1);
    const share = (a[k] / tot[k]) * 100;
    const p = Math.round(share / 5) * 5 + rng.pick([-10, -5, 5, 10]);
    if (p > 5 && p < 95 && Math.abs(share - p) >= 3) {
      all.push({
        text: `In ${M[k]}, ${n1} accounted for more than ${p}% of total ${ctx.metric}.`,
        truth: share > p,
        why: `${a[k]} / ${tot[k]} = ${fmtNum(share, 1)} %.`,
      });
    }
    // F: fell at least once
    const fell = b.some((x, i) => i > 0 && x < b[i - 1]);
    all.push({
      text: `${n2}'s ${ctx.metric} fell in at least one month.`,
      truth: fell,
      why: fell ? `Ja, z. B. ${M[b.findIndex((x, i) => i > 0 && x < b[i - 1]) - 1]}→${M[b.findIndex((x, i) => i > 0 && x < b[i - 1])]}.` : `Nein, ${n2} steigt oder bleibt gleich.`,
    });
    // G: average above X
    const avgB = mean(b);
    const X = Math.round((avgB * rng.pick([0.85, 0.9, 1.1, 1.15])) / 10) * 10;
    if (Math.abs(avgB - X) / avgB >= 0.05) {
      all.push({
        text: `The average monthly number of ${ctx.metric} via ${n2} was above ${X}.`,
        truth: avgB > X,
        why: `Durchschnitt ${n2}: ${fmtNum(avgB, 1)}.`,
      });
    }
    const count = d === 3 ? 5 : 4;
    if (all.length < count) continue;
    const pick = rng.sample(all, count);
    const t = pick.filter((x) => x.truth).length;
    if (t >= 1 && t <= count - 1) {
      pickedStmts = pick;
      break;
    }
  }
  const answers = pickedStmts.map((s, i) => (s.truth ? i : -1)).filter((i) => i >= 0);
  return {
    ...base('data-stmt', D, 'statements', seed, d),
    type: 'multi',
    visual: {
      kind: 'bars',
      title: `Monthly ${ctx.metric} by channel`,
      categories: M,
      series: [
        { name: n1, values: a },
        { name: n2, values: b },
      ],
    },
    prompt: 'Which of the following statements are supported by the chart? Select all that apply.',
    options: pickedStmts.map((s) => ({ text: s.text })),
    answers,
    explanation: pickedStmts.map((s, i) => `${s.truth ? '✓' : '✗'} ${String.fromCharCode(65 + i)}: ${s.why}`).join('\n'),
    trap: 'Falle: Nur ankreuzen, was der Chart eindeutig belegt – „mehr als doppelt“ heißt > 2×, und „jeden Monat“ duldet keine Ausnahme.',
    defaultTag: 'irrelevant-info',
    meta: { a, b },
  };
}

export const DATA_GENERATORS: Generator[] = [
  { id: 'data-median', section: D, kind: 'median', weight: 2, difficulties: [1, 2, 3], generate: medianQ },
  { id: 'data-stmt', section: D, kind: 'statements', weight: 3, difficulties: [1, 2, 3], generate: statementsQ },
];

export const _test = { median, mean, round };
