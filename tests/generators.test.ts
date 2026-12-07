/**
 * Property tests for every procedural generator:
 * correct answer is always among the options, options are distinct, no broken text,
 * reproducible from the seed – and the maths is re-computed independently from the raw inputs (meta).
 */
import { describe, expect, it } from 'vitest';
import { GENERATORS } from '../src/questions';
import type { Difficulty, Question, SingleQuestion, Visual } from '../src/questions/types';

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const NAMES = ['Arcadia', 'Borealis', 'Cobalt', 'Dynamo', 'Ember', 'Anna', 'Ben', 'Chloé', 'David', 'Elif'];
type BarsVisual = Extract<Visual, { kind: 'bars' }>;

function permutations(n: number): number[][] {
  if (n === 1) return [[0]];
  return permutations(n - 1).flatMap((p) => Array.from({ length: p.length + 1 }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)]));
}

/** turns a rule sentence into a predicate over p[item] = day index */
function parseRule(text: string, items: string[]): (p: number[]) => boolean {
  const who = items
    .map((x, i) => ({ i, at: text.indexOf(x) }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((x) => x.i);
  const days = WEEK.map((d, i) => ({ i, at: text.indexOf(d) }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((x) => x.i);
  const [x, y] = who;
  let m: RegExpMatchArray | null;
  if (text.includes('immediately after')) return (p) => p[x] === p[y] + 1;
  if (text.includes('earlier in the week than')) return (p) => p[x] < p[y];
  if (text.includes('not on consecutive days')) return (p) => Math.abs(p[x] - p[y]) > 1;
  if ((m = text.match(/^There (?:is exactly one day|are exactly (\d+) days) between/))) {
    const gap = m[1] ? Number(m[1]) : 1;
    return (p) => Math.abs(p[x] - p[y]) - 1 === gap;
  }
  if (text.includes('is either on')) return (p) => p[x] === days[0] || p[x] === days[1];
  if (text.includes('is not on')) return (p) => p[x] !== days[0];
  if (text.includes('is later than')) return (p) => p[x] > days[0];
  if (/ is on \w+day\.$/.test(text)) return (p) => p[x] === days[0];
  throw new Error(`unknown rule "${text}"`);
}

const RULE_TESTS: Record<string, (desc: string) => boolean> = {
  'Parcels over 20 kg go by freight forwarder.': (s) => Number(s.match(/(\d+) kg/)![1]) > 20,
  'Parcels to island addresses go by ferry courier.': (s) => s.includes('island address'),
  'Parcels going abroad go by international post.': (s) => s.includes('address abroad'),
  'Express parcels go by air courier.': (s) => s.includes(', express,'),
  'Fragile parcels go by specialist courier.': (s) => s.includes(', fragile,'),
  'Parcels worth more than €1,000 go by insured courier.': (s) => num(s.match(/worth €([\d,]+)/)![1]) > 1000,
  'Expenses above €10,000 are approved by the CFO.': (s) => num(s.match(/Expense: €([\d,]+)/)![1]) > 10000,
  'Client events are approved by a partner.': (s) => s.includes('for a client event'),
  'Software purchases are approved by the IT lead.': (s) => s.includes('software licences'),
  'Expenses outside the budget are approved by the finance controller.': (s) => s.includes('not in the approved budget'),
  'International travel is approved by the travel desk.': (s) => s.includes('international business trip'),
  'Tickets reporting a security issue go to the security team.': (s) => s.includes('reports a security issue'),
  'Tickets from VIP customers go to the key account desk.': (s) => s.includes('from a VIP customer'),
  'Tickets written in French go to the Geneva hub.': (s) => s.includes('written in French'),
  'Billing tickets go to the finance desk.': (s) => s.includes('about an invoice'),
  'Tickets open for more than 48 hours go to the escalation team.': (s) => Number(s.match(/open for (\d+) hours/)![1]) > 48,
};

/** "… go by ferry courier." → "Ferry courier" · "… approved by the CFO." → "CFO" */
function outcomeOf(rule: string): string {
  const cut = Math.max(rule.lastIndexOf(' by '), rule.lastIndexOf(' to '));
  const o = rule.slice(cut + 4).replace(/\.$/, '').replace(/^(the|a) /, '');
  return o[0].toUpperCase() + o.slice(1);
}

function evalStatement(text: string, v: BarsVisual): boolean {
  const [A, B] = v.series;
  const M = v.categories;
  const ser = (name: string) => v.series.find((x) => x.name === name)!.values;
  const tot = A.values.map((x, k) => x + B.values[k]);
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  let m: RegExpMatchArray | null;
  if (text.startsWith(`${A.name} had more `) && text.endsWith(' in every month.')) return A.values.every((x, k) => x > B.values[k]);
  if (text.startsWith('Total ') && text.endsWith('increased every month.')) return tot.every((x, k) => k === 0 || x > tot[k - 1]);
  if ((m = text.match(/^(.+?) \S.* in (\w+) were more than double those in (\w+)\.$/))) {
    const name = v.series.map((x) => x.name).find((x) => text.startsWith(`${x} `))!;
    const vals = ser(name);
    return vals[M.indexOf(m[2])] > 2 * vals[M.indexOf(m[3])];
  }
  if ((m = text.match(/^(.+)'s largest month-on-month increase was from (\w+) to (\w+)\.$/))) {
    const vals = ser(m[1]);
    const incs = vals.slice(1).map((x, k) => x - vals[k]);
    return incs.indexOf(Math.max(...incs)) === M.indexOf(m[2]);
  }
  if ((m = text.match(/^In (\w+), (.+) accounted for more than (\d+)% of total/))) {
    const k = M.indexOf(m[1]);
    return ser(m[2])[k] / tot[k] > Number(m[3]) / 100;
  }
  if ((m = text.match(/^(.+)'s .+ fell in at least one month\.$/))) {
    const vals = ser(m[1]);
    return vals.some((x, i) => i > 0 && x < vals[i - 1]);
  }
  if ((m = text.match(/^The average monthly number of .+ via (.+) was above (\d+)\.$/))) return mean(ser(m[1])) > Number(m[2]);
  throw new Error(`unknown statement "${text}"`);
}

const SEEDS = Array.from({ length: 120 }, (_, i) => 1000 + i * 7919);
const DIFFS: Difficulty[] = [1, 2, 3];

/** "−12.5%" → -12.5 · "€1,234.50" → 1234.5 · "2.88 million" → 2880000 · "+2.0 pp" → 2 */
function num(text: string): number {
  const t = text.replace(/−/g, '-').replace(/[€$£¥,≈\s]/g, '');
  const m = t.match(/[-+]?\d*\.?\d+/);
  if (!m) throw new Error(`no number in "${text}"`);
  let v = parseFloat(m[0]);
  if (/billion/.test(text)) v *= 1e9;
  else if (/million/.test(text)) v *= 1e6;
  return v;
}

const close = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol + 1e-9;
const correctText = (q: SingleQuestion) => q.options[q.answer].text;
const allText = (q: Question): string =>
  [q.context ?? '', q.prompt, q.explanation, q.trap, JSON.stringify(q.visual ?? {}), ...(q.type === 'numeric' ? [] : q.options.map((o) => o.text))].join(' | ');

function tableRows(v: Visual | undefined): (string | number)[][] {
  if (!v || v.kind !== 'table') throw new Error('expected table');
  return v.rows;
}

describe.each(GENERATORS.map((g) => [g.id, g] as const))('generator %s', (_id, g) => {
  it('produces valid, distinct, deterministic questions', () => {
    for (const d of DIFFS) {
      for (const seed of SEEDS) {
        const q = g.generate(seed, d);
        expect(q.section).toBe(g.section);
        expect(q.difficulty).toBe(d);
        expect(q.ref).toEqual({ src: 'gen', gen: g.id, seed, difficulty: d });
        expect(q.prompt.length).toBeGreaterThan(5);
        expect(q.explanation.length).toBeGreaterThan(5);
        expect(q.trap.length).toBeGreaterThan(5);
        expect(allText(q)).not.toMatch(/NaN|undefined|Infinity|\[object/);
        if (q.type === 'single') {
          expect(q.options.length).toBeGreaterThanOrEqual(2);
          expect(q.answer).toBeGreaterThanOrEqual(0);
          expect(q.answer).toBeLessThan(q.options.length);
          const texts = q.options.map((o) => o.text);
          expect(new Set(texts).size, `duplicate options in ${q.id}: ${texts.join(' / ')}`).toBe(texts.length);
          expect(q.options[q.answer].tag, `correct option tagged as error in ${q.id}`).toBeUndefined();
        } else if (q.type === 'multi') {
          expect(q.answers.length).toBeGreaterThanOrEqual(1);
          expect(q.answers.length).toBeLessThan(q.options.length);
          expect(new Set(q.answers).size).toBe(q.answers.length);
          for (const i of q.answers) expect(i).toBeLessThan(q.options.length);
          expect(new Set(q.options.map((o) => o.text)).size).toBe(q.options.length);
        } else {
          expect(Number.isFinite(q.answer)).toBe(true);
          expect(q.answer).toBeGreaterThan(0);
          expect(q.tolerance).toBeGreaterThanOrEqual(0);
          for (const w of q.wrongGuesses ?? []) expect(Math.abs(w.value - q.answer)).toBeGreaterThan(q.tolerance);
        }
        // same seed → same question
        expect(g.generate(seed, d)).toEqual(q);
      }
    }
  });
});

/* ---------------- maths re-computed from the raw inputs ---------------- */

type Check = (q: Question) => void;

const single = (q: Question): SingleQuestion => {
  if (q.type !== 'single') throw new Error(`${q.id} is not single choice`);
  return q;
};

const CHECKS: Record<string, Check> = {
  'mm-pct': (q) => {
    const { p, n, result } = q.meta as { p: number; n: number; result: number };
    expect(close(result, (p * n) / 100, 1e-9)).toBe(true);
    expect(num(correctText(single(q)))).toBeCloseTo(result, 6);
  },
  'mm-growth': (q) => {
    const { from, to } = q.meta as { from: number; to: number };
    expect(close(num(correctText(single(q))), ((to - from) / from) * 100, 0.05)).toBe(true);
  },
  'mm-frac': (q) => {
    const s = single(q);
    const { n, den } = q.meta as { n: number; den: number };
    if (q.prompt.startsWith('Express')) {
      expect(close(num(correctText(s)), (100 * n) / den, 0.051)).toBe(true);
    } else {
      const target = parseFloat(q.prompt.match(/([\d.]+)%/)![1]);
      const val = (t: string) => {
        const [a, b] = t.split('/').map(Number);
        return (100 * a) / b;
      };
      expect(correctText(s)).toBe(`${n}/${den}`);
      for (const o of s.options) expect(Math.abs(val(o.text) - target)).toBeGreaterThanOrEqual(Math.abs(val(correctText(s)) - target));
    }
  },
  'mm-mult': (q) => {
    const { a, b, result } = q.meta as { a: number; b: number; result: number };
    expect(result / (a * b)).toBeCloseTo(1, 9);
    expect(num(correctText(single(q))) / result).toBeCloseTo(1, 9);
  },
  'mm-div': (q) => {
    const { a, dv, result } = q.meta as { a: number; dv: number; result: number };
    expect(result).toBeCloseTo(a / dv, 9);
    expect(num(correctText(single(q)))).toBeCloseTo(result, 6);
  },
  'mm-est': (q) => {
    const s = single(q);
    const { exact } = q.meta as { exact: number };
    const c = num(correctText(s));
    expect(Math.abs(c - exact) / exact).toBeLessThan(0.06);
    for (const o of s.options) expect(Math.abs(num(o.text) - exact)).toBeGreaterThanOrEqual(Math.abs(c - exact));
  },
  'mm-rev': (q) => {
    const { original, final, g } = q.meta as { original: number; final: number; g: number };
    expect(original * (1 + g / 100)).toBeCloseTo(final, 6);
    expect(num(correctText(single(q)))).toBeCloseTo(original, 6);
  },
  'mm-comp': (q) => {
    const s = single(q);
    const m = q.meta as Record<string, number>;
    if ('a' in m) {
      expect(m.result).toBeCloseTo((1 + m.a / 100) * (1 + m.b / 100) - 1, 9);
      expect(close(num(correctText(s)), m.result * 100, 0.05)).toBe(true);
    } else if ('g' in m && 'result' in m) {
      expect(m.result).toBeCloseTo((1 + m.g / 100) ** 3 - 1, 9);
      expect(close(num(correctText(s)), m.result * 100, 0.05)).toBe(true);
    } else if ('total' in m) {
      expect((1 + m.g / 100) ** 2 - 1).toBeCloseTo(m.total / 100, 9);
      expect(num(correctText(s))).toBe(m.g);
    } else {
      expect(m.exact).toBeCloseTo(Math.log(2) / Math.log(1 + m.r / 100), 9);
      const c = num(correctText(s));
      expect(Math.abs(c - m.exact)).toBeLessThanOrEqual(1);
      for (const o of s.options) expect(Math.abs(num(o.text) - m.exact)).toBeGreaterThanOrEqual(Math.abs(c - m.exact));
    }
  },
  'num-growth': (q) => {
    const m = q.meta as Record<string, number>;
    const c = num(correctText(single(q)));
    if ('projection' in m) {
      expect(m.projection).toBe(Math.round(m.to * (m.to / m.from)));
      expect(c).toBe(m.projection);
    } else if ('a1' in m) {
      expect(close(c, (100 * (m.a2 + m.b2 - m.a1 - m.b1)) / (m.a1 + m.b1), 0.05)).toBe(true);
    } else {
      expect(close(c, (100 * (m.to - m.from)) / m.from, 0.05)).toBe(true);
    }
  },
  'num-share': (q) => {
    const m = q.meta as Record<string, number>;
    const c = num(correctText(single(q)));
    if ('a1' in m) expect(close(c, 100 * (m.a2 / m.t2 - m.a1 / m.t1), 0.05)).toBe(true);
    else expect(close(c, (100 * m.value) / m.total, 0.05)).toBe(true);
  },
  'num-pp': (q) => {
    const m = q.meta as Record<string, number>;
    const c = num(correctText(single(q)));
    if ('m1' in m) expect(close(c, (100 * (m.s2 * m.m2 - m.s1 * m.m1)) / (m.s1 * m.m1), 0.05)).toBe(true);
    else if (q.prompt.includes('percentage points')) expect(close(c, m.s2 - m.s1, 0.05)).toBe(true);
    else expect(close(c, (100 * (m.s2 - m.s1)) / m.s1, 0.05)).toBe(true);
  },
  'num-margin': (q) => {
    const s = single(q);
    const m = q.meta as Record<string, number | string>;
    if ('best' in m) {
      const rows = tableRows(q.visual).map((r) => ({ name: String(r[0]), R: num(String(r[1])), C: num(String(r[2])), O: num(String(r[3])) }));
      const margins = rows.map((r) => (r.R - r.C - r.O) / r.R);
      const best = rows[margins.indexOf(Math.max(...margins))].name;
      expect(correctText(s)).toBe(best);
      expect(m.best).toBe(best);
      return;
    }
    const { R, C, O } = m as Record<string, number>;
    const expected = q.prompt.includes('gross') ? (R - C) / R : (R - C - O) / R;
    expect(close(num(correctText(s)), expected * 100, 0.05)).toBe(true);
  },
  'num-be': (q) => {
    const m = q.meta as Record<string, number>;
    const c = num(correctText(single(q)));
    expect(c).toBe(m.answer);
    if ('T' in m) expect(m.answer).toBe(Math.ceil((m.F + m.T) / (m.p - m.v) - 1e-9));
    else if ('x' in m) expect(m.answer).toBeCloseTo(m.F / (m.p - m.x - m.v) - m.F / (m.p - m.v), 6);
    else expect(m.answer).toBe(Math.ceil(m.F / (m.p - m.v) - 1e-9));
  },
  'num-wavg': (q) => {
    const m = q.meta as { n: number[]; a: number[]; nD?: number; X?: number; answer?: number };
    const sumNA = m.n.reduce((s, x, i) => s + x * m.a[i], 0);
    const sumN = m.n.reduce((s, x) => s + x, 0);
    const c = num(correctText(single(q)));
    if (m.nD !== undefined && m.X !== undefined) expect(close(c, (m.X * (sumN + m.nD) - sumNA) / m.nD, 0.005)).toBe(true);
    else expect(close(c, sumNA / sumN, 0.005)).toBe(true);
  },
  'num-fx': (q) => {
    const s = single(q);
    const m = q.meta as Record<string, number | string>;
    const v = q.visual;
    if (!v || v.kind !== 'table') throw new Error('table expected');
    if ('best' in m) {
      const eur = v.rows.map((r) => ({ name: String(r[0]), e: num(String(r[1])) / num(String(r[2])) }));
      const best = eur.reduce((a, b) => (b.e > a.e ? b : a));
      expect(correctText(s)).toBe(best.name);
      return;
    }
    const { local, rate } = m as Record<string, number>;
    const millions = v.title?.includes('thousands') ? local / rate / 1000 : local / rate;
    expect(close(num(correctText(s)), millions, q.difficulty === 2 ? 0.005 : 0.05)).toBe(true);
  },
  'num-ratio': (q) => {
    const s = single(q);
    const m = q.meta as Record<string, number>;
    if ('a' in m) {
      const [x, y] = correctText(s).split(':').map((t) => Number(t.trim()));
      expect(x / y).toBeCloseTo(m.a / m.b, 9);
      const g = (p: number, r: number): number => (r ? g(r, p % r) : p);
      expect(g(x, y)).toBe(1);
    } else if ('E' in m) {
      expect(close(num(correctText(s)), (m.R * 1e6) / m.E, 1)).toBe(true);
    } else {
      expect(m.answer).toBeCloseTo((m.Ri * m.Ej) / m.Rj, 6);
      expect(num(correctText(s))).toBeCloseTo(m.answer, 6);
    }
  },
  'num-index': (q) => {
    const m = q.meta as { P?: number; changes: number[]; answer: number };
    const f = m.changes.reduce((acc, c) => acc * (1 + c / 100), 1);
    const c = num(correctText(single(q)));
    if (m.P !== undefined) {
      expect(m.answer).toBeCloseTo(m.P * f, 6);
      expect(close(c, m.answer, 0.005)).toBe(true);
    } else {
      expect(m.answer).toBeCloseTo(1 / f - 1, 9);
      expect(close(c, m.answer * 100, 0.05)).toBe(true);
    }
  },
  'num-chart': (q) => {
    const s = single(q);
    const { a, b } = q.meta as { a: number[]; b: number[] };
    const Q = ['Q1', 'Q2', 'Q3', 'Q4'];
    const argmax = (xs: number[]) => xs.indexOf(Math.max(...xs));
    if (q.difficulty === 1) expect(correctText(s)).toBe(Q[argmax(a.map((x, i) => x + b[i]))]);
    else if (q.difficulty === 2) expect(correctText(s)).toBe(Q[argmax(b.map((x, i) => x - a[i]))]);
    else {
      const t0 = a[0] + b[0];
      const t3 = a[3] + b[3];
      expect(close(num(correctText(s)), (100 * (t3 - t0)) / t0, 0.05)).toBe(true);
    }
  },
  'data-median': (q) => {
    const s = single(q);
    const m = q.meta as { values: number[]; median?: number; answer?: number };
    const v = m.values.slice().sort((x, y) => x - y);
    const n = v.length;
    if (m.median !== undefined) {
      const med = n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2;
      expect(m.median).toBe(med);
      expect(num(correctText(s))).toBeCloseTo(med, 6);
    } else {
      const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
      const drop = mean(v) - mean(v.slice(0, -1));
      expect(m.answer).toBeCloseTo(drop, 9);
      expect(close(num(correctText(s)), drop, 0.05)).toBe(true);
    }
  },
  'ps-sched': (q) => {
    // re-solve the puzzle from the rule TEXT the player sees: exactly one schedule must fit
    const s = single(q);
    const { solution, n } = q.meta as { solution: number[]; n: number };
    const items = NAMES.filter((x) => q.context!.includes(x));
    expect(items.length).toBe(n);
    const rules = (q.visual as { items: string[] }).items.map((t) => parseRule(t, items));
    const fits = permutations(n).filter((p) => rules.every((r) => r(p)));
    expect(fits.length, `${q.id} has ${fits.length} solutions`).toBe(1);
    expect(fits[0]).toEqual(solution);
    const asked = items.findIndex((x) => q.prompt.includes(x));
    if (q.prompt.startsWith('On which day')) expect(correctText(s)).toBe(WEEK[fits[0][asked]]);
    else {
      const day = WEEK.findIndex((x) => q.prompt.includes(x));
      expect(correctText(s)).toBe(items[fits[0].indexOf(day)]);
    }
  },
  'ps-rules': (q) => {
    // evaluate the visible rules against the visible case description, first hit wins
    const s = single(q);
    const desc = q.context!.split('\n\n')[1];
    const rules = (q.visual as { items: string[] }).items.map((t) => t.replace(/^\d+\.\s*/, ''));
    const first = rules.find((r) => {
      const test = RULE_TESTS[r];
      if (!test) throw new Error(`unknown rule "${r}"`);
      return test(desc);
    });
    expect(first, `no rule applies in ${q.id}`).toBeDefined();
    expect(correctText(s)).toBe(outcomeOf(first!));
  },
  'data-stmt': (q) => {
    // every statement is re-evaluated against the chart data
    if (q.type !== 'multi' || q.visual?.kind !== 'bars') throw new Error('multi + bars expected');
    const truth = q.options.map((o) => evalStatement(o.text, q.visual as BarsVisual));
    expect(q.answers.slice().sort()).toEqual(truth.flatMap((t, i) => (t ? [i] : [])));
  },
  'ps-rate': (q) => {
    if (q.type !== 'numeric') throw new Error('numeric expected');
    const m = q.meta as Record<string, number | number[]>;
    const ans = q.answer;
    if ('caps' in m) expect(ans).toBe(Math.min(...(m.caps as number[])) * (m.h as number));
    else if ('s' in m) {
      const { a, b, s, N } = m as Record<string, number>;
      const t = N <= a * s ? N / a : s + (N - a * s) / (a + b);
      expect(ans).toBeCloseTo(t, 6);
    } else if ('inflow' in m) {
      const { B, c, p, inflow, k } = m as Record<string, number>;
      let left = B;
      let day = 0;
      while (left > 1e-9 && day < 10_000) {
        const clerks = day < k ? c : c + 1;
        left -= clerks * p - inflow;
        day++;
      }
      expect(ans).toBe(day);
    } else if ('N' in m) {
      const { a, b, N } = m as Record<string, number>;
      expect(ans).toBeCloseTo(N / (a + b), 6);
    }
  },
};

describe('maths re-computed from raw inputs', () => {
  for (const g of GENERATORS) {
    const check = CHECKS[g.id];
    if (!check) continue;
    it(g.id, () => {
      for (const d of DIFFS) for (const seed of SEEDS) check(g.generate(seed, d));
    });
  }
});
