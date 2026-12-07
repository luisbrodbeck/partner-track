/**
 * Curated question banks: structure, answer keys, syllogisms (Venn brute force),
 * Hersey-Blanchard mapping, problem-solving arithmetic and "no answer-length giveaway".
 */
import { describe, expect, it } from 'vitest';
import { BANKS, buildQuestion, fromBank } from '../src/questions';
import { ERROR_TAGS } from '../src/questions/tags';
import type { BankChoice, BankItem, BankNumeric, HBStyle, SectionId, Stmt } from '../src/questions/types';

const CURATED: SectionId[] = ['critical', 'data', 'business', 'leadership', 'problem'];
const all: { item: BankItem; section: SectionId }[] = CURATED.flatMap((s) => BANKS[s].map((item) => ({ item, section: s })));
const choices = all.filter((x): x is { item: BankChoice; section: SectionId } => x.item.type !== 'numeric');

describe('bank structure', () => {
  it('has unique ids and at least 25 items per curated section', () => {
    const ids = all.map((x) => x.item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of CURATED) expect(BANKS[s].length, s).toBeGreaterThanOrEqual(25);
  });

  it.each(all.map((x) => [x.item.id, x] as const))('%s is well-formed', (_id, { item, section }) => {
    expect([1, 2, 3]).toContain(item.difficulty);
    expect(item.prompt.length).toBeGreaterThan(5);
    expect(item.explanation.length).toBeGreaterThan(10);
    expect(item.trap.startsWith('Falle')).toBe(true);
    const text = JSON.stringify(item);
    expect(text).not.toMatch(/\bundefined\b|\bNaN\b|\bTODO\b|lorem ipsum/);
    if (item.defaultTag) expect(ERROR_TAGS).toHaveProperty(item.defaultTag);
    if (item.type === 'numeric') {
      expect(Number.isFinite(item.answer)).toBe(true);
      for (const w of item.wrongGuesses ?? []) {
        expect(Math.abs(w.value - item.answer)).toBeGreaterThan(item.tolerance ?? 0);
        expect(ERROR_TAGS).toHaveProperty(w.tag);
      }
      return;
    }
    const n = item.options.length;
    expect(item.answer).toBeGreaterThanOrEqual(0);
    expect(item.answer).toBeLessThan(n);
    expect(new Set(item.options.map((o) => o.text)).size, 'duplicate option').toBe(n);
    expect(item.options[item.answer].tag, 'correct option must not carry an error tag').toBeUndefined();
    item.options.forEach((o, i) => {
      if (i !== item.answer) expect(o.tag ?? item.defaultTag, `wrong option ${i} needs an error tag`).toBeDefined();
      if (o.tag) expect(ERROR_TAGS).toHaveProperty(o.tag);
    });
    if (section === 'business') expect(n).toBe(2);
    if (section === 'leadership') expect(n).toBe(4);
    if (section === 'critical' || section === 'data') expect(n).toBeGreaterThanOrEqual(2);
  });
});

describe('fromBank', () => {
  it('keeps the correct answer when shuffling and respects fixed order', () => {
    for (const { item, section } of choices) {
      for (let seed = 1; seed <= 25; seed++) {
        const q = fromBank(item, section, seed * 7919);
        if (q.type !== 'single') throw new Error('single expected');
        expect(q.options[q.answer].text).toBe(item.options[item.answer].text);
        expect(q.options.map((o) => o.text).sort()).toEqual(item.options.map((o) => o.text).sort());
        if (item.fixedOrder) expect(q.options.map((o) => o.text)).toEqual(item.options.map((o) => o.text));
        if (item.hb) {
          const styles = q.meta!.styles as HBStyle[];
          expect(styles[q.answer]).toBe(STYLE_FOR[item.hb.readiness]);
          q.options.forEach((o, i) => expect(o.text).toBe(item.options[item.hb!.styles.indexOf(styles[i])].text));
        }
      }
    }
  });

  it('rebuilds bank questions from their reference', () => {
    const { item } = choices[0];
    const q = buildQuestion({ src: 'bank', id: item.id }, 42);
    expect(q.id).toBe(item.id);
    expect(q.ref).toEqual({ src: 'bank', id: item.id });
  });

  it('shuffles: the correct answer is not stuck in one position', () => {
    const pos = new Map<number, number>();
    for (const { item, section } of choices.filter((c) => !c.item.fixedOrder && c.item.options.length === 4)) {
      const q = fromBank(item, section, 12345);
      if (q.type === 'single') pos.set(q.answer, (pos.get(q.answer) ?? 0) + 1);
    }
    expect(pos.size).toBe(4);
  });
});

/* ---------------- syllogisms: brute force over all Venn models ---------------- */

/** Does `concl` follow from `premises`? Checks every possible set of inhabited Venn regions. */
function follows(premises: Stmt[], concl: Stmt, existentialImport: boolean): boolean {
  const terms = [...new Set([...premises, concl].flatMap((s) => [s.a, s.b]))];
  const bit = (t: string) => 1 << terms.indexOf(t);
  const regions = 1 << terms.length;
  const holds = (s: Stmt, inhabited: number[]) => {
    const A = bit(s.a);
    const B = bit(s.b);
    switch (s.q) {
      case 'all':
        return !inhabited.some((r) => r & A && !(r & B));
      case 'no':
        return !inhabited.some((r) => r & A && r & B);
      case 'some':
        return inhabited.some((r) => r & A && r & B);
      case 'somenot':
        return inhabited.some((r) => r & A && !(r & B));
    }
  };
  for (let model = 0; model < 2 ** regions; model++) {
    const inhabited = [...Array(regions).keys()].filter((r) => model & (1 << r));
    if (existentialImport && !terms.every((t) => inhabited.some((r) => r & bit(t)))) continue;
    if (premises.every((p) => holds(p, inhabited)) && !holds(concl, inhabited)) return false;
  }
  return true;
}

describe('syllogisms', () => {
  it('the brute-force checker knows the classic cases', () => {
    const barbara = [{ q: 'all', a: 'A', b: 'B' }, { q: 'all', a: 'B', b: 'C' }] as Stmt[];
    expect(follows(barbara, { q: 'all', a: 'A', b: 'C' }, false)).toBe(true);
    expect(follows(barbara, { q: 'all', a: 'C', b: 'A' }, false)).toBe(false);
    // "some A are C" needs existential import
    expect(follows(barbara, { q: 'some', a: 'A', b: 'C' }, false)).toBe(false);
    expect(follows(barbara, { q: 'some', a: 'A', b: 'C' }, true)).toBe(true);
    // undistributed middle
    expect(follows([{ q: 'all', a: 'A', b: 'B' }, { q: 'some', a: 'B', b: 'C' }], { q: 'some', a: 'A', b: 'C' }, true)).toBe(false);
  });

  const syllogisms = BANKS.critical.filter((x): x is BankChoice => x.kind === 'syllogism' && x.type !== 'numeric');

  it('every syllogism carries machine-checkable logic', () => {
    expect(syllogisms.length).toBeGreaterThanOrEqual(10);
    for (const s of syllogisms) expect(s.logic, s.id).toBeDefined();
  });

  it.each(syllogisms.map((s) => [s.id, s] as const))('%s: answer key is right under both readings', (_id, s) => {
    const { premises, conclusion, conclusions } = s.logic!;
    if (conclusion) {
      // options: 0 = "Yes – follows", 1 = "No"
      const expected = s.answer === 0;
      expect(follows(premises, conclusion, false)).toBe(expected);
      expect(follows(premises, conclusion, true)).toBe(expected);
    } else {
      expect(conclusions!.length).toBe(s.options.length);
      conclusions!.forEach((c, i) => {
        expect(follows(premises, c, false), `option ${i}`).toBe(i === s.answer);
        expect(follows(premises, c, true), `option ${i} (existential reading)`).toBe(i === s.answer);
      });
    }
  });
});

/* ---------------- leadership: Hersey-Blanchard ---------------- */

const STYLE_FOR: Record<1 | 2 | 3 | 4, HBStyle> = { 1: 'tell', 2: 'sell', 3: 'participate', 4: 'delegate' };

describe('leadership (Hersey-Blanchard)', () => {
  const items = BANKS.leadership as BankChoice[];
  it('answer is always the style that matches the readiness level', () => {
    for (const it of items) {
      expect(it.hb, it.id).toBeDefined();
      expect(new Set(it.hb!.styles).size).toBe(4);
      expect(it.hb!.styles[it.answer]).toBe(STYLE_FOR[it.hb!.readiness]);
    }
  });
  it('covers every readiness level several times', () => {
    for (const r of [1, 2, 3, 4] as const) expect(items.filter((x) => x.hb!.readiness === r).length).toBeGreaterThanOrEqual(5);
  });
  it('tags wrong styles by direction of the mistake', () => {
    const order: HBStyle[] = ['tell', 'sell', 'participate', 'delegate'];
    for (const it of items) {
      const correct = order.indexOf(STYLE_FOR[it.hb!.readiness]);
      it.options.forEach((o, i) => {
        if (i === it.answer) return;
        const chosen = order.indexOf(it.hb!.styles[i]);
        expect(o.tag).toBe(chosen < correct ? 'too-directive' : it.hb!.styles[i] === 'delegate' ? 'too-hands-off' : 'too-supportive');
      });
    }
  });
});

/* ---------------- problem solving: re-compute every numeric answer ---------------- */

const ctx = (it: BankItem) => it.context ?? '';
const PROBLEM_SOLUTIONS: Record<string, (it: BankNumeric) => number> = {
  'ps-07': (it) => {
    if (it.visual?.kind !== 'table') throw new Error('table expected');
    return it.visual.rows.filter(([, months, target, rating, pip]) => Number(months) >= 12 && (parseFloat(String(target)) >= 100 || rating === 'Exceeds') && pip === 'No').length;
  },
  'ps-08': () => Math.ceil(1440 / 40 / (1 - 0.2)),
  'ps-11': () => Math.ceil((960 * 4) / (8 * 60)),
  'ps-12': () => (0.3 * 140) / (1 - 0.3),
  'ps-15': (it) => {
    const slots = [...ctx(it).matchAll(/[A-E] (\d+):(\d+)–(\d+):(\d+)/g)].map((m) => [+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]]);
    expect(slots.length).toBe(5);
    let best = 0;
    for (const [t] of slots) best = Math.max(best, slots.filter(([s, e]) => s <= t && t < e).length);
    return best;
  },
  'ps-16': () => {
    let best = { profit: -1, cakes: 0 };
    for (let c = 0; c <= 5; c++)
      for (let p = 0; p <= 6; p++) if (2 * c + p <= 10 && 8 * c + 5 * p > best.profit) best = { profit: 8 * c + 5 * p, cakes: c };
    return best.cakes;
  },
  'ps-17': () => 3 + Math.max(2, 4) + 1,
  'ps-18': () => 1000 * 0.1 + 4000 * 0.08 + (6500 - 5000) * 0.05,
  'ps-20': () => Math.min(...Array.from({ length: 11 }, (_, v) => 300 * v + 100 * Math.ceil(Math.max(0, 2400 - 120 * v) / 50))),
  'ps-21': () => 12 + 9 - (20 - 4),
  'ps-22': () => 2 + (120 - 2 * 15) / (15 + 10),
  'ps-23': () => 30 * 5 + 60,
};

describe('problem-solving bank', () => {
  const numeric = BANKS.problem.filter((x): x is BankNumeric => x.type === 'numeric');
  it('every numeric item has an independent solution', () => {
    expect(numeric.map((x) => x.id).sort()).toEqual(Object.keys(PROBLEM_SOLUTIONS).sort());
  });
  it.each(numeric.map((x) => [x.id, x] as const))('%s', (_id, item) => {
    expect(Math.abs(PROBLEM_SOLUTIONS[item.id](item) - item.answer)).toBeLessThanOrEqual((item.tolerance ?? 0) + 1e-9);
  });
  it('ps-10: the keyed route is the unique shortest one', () => {
    const item = BANKS.problem.find((x) => x.id === 'ps-10') as BankChoice;
    if (item.visual?.kind !== 'table') throw new Error('table expected');
    const names = item.visual.columns.slice(1);
    const dist = (a: string, b: string) => Number(item.visual!.kind === 'table' && item.visual!.rows[names.indexOf(a)][names.indexOf(b) + 1]);
    const len = (route: string) => {
      const stops = route.split(' → ');
      return stops.slice(1).reduce((s, x, i) => s + dist(stops[i], x), 0);
    };
    const lengths = item.options.map((o) => len(o.text));
    expect(Math.min(...lengths)).toBe(lengths[item.answer]);
    expect(lengths.filter((l) => l === lengths[item.answer]).length).toBe(1);
  });
});

/* ---------------- no giveaways: the right answer must not simply be the longest ---------------- */

describe('answer-length balance', () => {
  it.each(['critical', 'data', 'business', 'leadership'] as SectionId[])('%s', (s) => {
    const items = (BANKS[s] as BankItem[]).filter((x): x is BankChoice => x.type !== 'numeric' && !x.fixedOrder);
    const longest = items.filter((x) => {
      const L = x.options.map((o) => o.text.length);
      return L[x.answer] > Math.max(...L.filter((_, i) => i !== x.answer));
    }).length;
    const share = longest / items.length;
    const chance = 1 / (items[0].options.length);
    // allow some slack around chance level, but never a reliable "pick the longest" strategy
    expect(share, `${s}: correct option is the longest in ${longest}/${items.length}`).toBeLessThanOrEqual(chance + 0.15);
  });
});
