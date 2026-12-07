/** Question registry: generators + curated banks, conversion, and picking questions for rounds. */
import { Rng, hashString, randomSeed } from '../lib/rng';
import { SPRINT_GENERATORS } from './generators/sprint';
import { NUMERICAL_GENERATORS } from './generators/numerical';
import { DATA_GENERATORS } from './generators/data';
import { PROBLEM_GENERATORS } from './generators/problem';
import { CRITICAL_BANK } from './banks/critical';
import { DATA_BANK } from './banks/data';
import { BUSINESS_BANK } from './banks/business';
import { LEADERSHIP_BANK } from './banks/leadership';
import { PROBLEM_BANK } from './banks/problem';
import { sectionsForVersion } from './sections';
import type { BankItem, Difficulty, Generator, Question, QuestionRef, SectionId } from './types';

export const GENERATORS: Generator[] = [
  ...SPRINT_GENERATORS,
  ...NUMERICAL_GENERATORS,
  ...DATA_GENERATORS,
  ...PROBLEM_GENERATORS,
];
const GEN_BY_ID = new Map(GENERATORS.map((g) => [g.id, g]));

export const BANKS: Record<SectionId, BankItem[]> = {
  sprint: [],
  numerical: [],
  critical: CRITICAL_BANK,
  data: DATA_BANK,
  business: BUSINESS_BANK,
  leadership: LEADERSHIP_BANK,
  problem: PROBLEM_BANK,
};

const BANK_BY_ID = new Map<string, { item: BankItem; section: SectionId }>();
for (const s of Object.keys(BANKS) as SectionId[]) for (const item of BANKS[s]) BANK_BY_ID.set(item.id, { item, section: s });

/** Share of procedurally generated questions per section (the rest comes from the curated bank). */
export const GEN_SHARE: Record<SectionId, number> = {
  sprint: 1,
  numerical: 1,
  critical: 0,
  data: 0.4,
  business: 0,
  leadership: 0,
  problem: 0.5,
};

export function generatorsFor(section: SectionId): Generator[] {
  return GENERATORS.filter((g) => g.section === section);
}

/** Curated item → playable question. Options are shuffled (seeded) unless the order is meaningful. */
export function fromBank(item: BankItem, section: SectionId, shuffleSeed: number): Question {
  const common = {
    id: item.id,
    ref: { src: 'bank' as const, id: item.id },
    section,
    difficulty: item.difficulty,
    kind: item.kind,
    context: item.context,
    visual: item.visual,
    prompt: item.prompt,
    explanation: item.explanation,
    trap: item.trap,
    defaultTag: item.defaultTag,
  };
  if (item.type === 'numeric') {
    return {
      ...common,
      type: 'numeric',
      answer: item.answer,
      tolerance: item.tolerance ?? 0,
      unit: item.unit,
      wrongGuesses: item.wrongGuesses,
    };
  }
  const order = item.fixedOrder ? item.options.map((_, i) => i) : new Rng(shuffleSeed).shuffle(item.options.map((_, i) => i));
  const q: Question = {
    ...common,
    type: 'single',
    options: order.map((i) => ({ ...item.options[i] })),
    answer: order.indexOf(item.answer),
  };
  if (item.hb) q.meta = { readiness: item.hb.readiness, styles: order.map((i) => item.hb!.styles[i]) };
  return q;
}

export function refExists(ref: QuestionRef): boolean {
  return ref.src === 'gen' ? GEN_BY_ID.has(ref.gen) : BANK_BY_ID.has(ref.id);
}

/** Re-create a question from its reference (bank options get a fresh shuffle). */
export function buildQuestion(ref: QuestionRef, shuffleSeed: number = randomSeed()): Question {
  if (ref.src === 'gen') {
    const g = GEN_BY_ID.get(ref.gen);
    if (!g) throw new Error(`Unknown generator ${ref.gen}`);
    return g.generate(ref.seed, ref.difficulty);
  }
  const b = BANK_BY_ID.get(ref.id);
  if (!b) throw new Error(`Unknown bank item ${ref.id}`);
  return fromBank(b.item, b.section, shuffleSeed);
}

/** Same task type with new numbers (generated) – or the same item (bank). Used for the 2nd revenge round. */
export function variantRef(ref: QuestionRef, seed: number): QuestionRef {
  return ref.src === 'gen' ? { ...ref, seed } : ref;
}

/** Efraimidis–Spirakis weighted shuffle */
function weightedOrder(gens: Generator[], rng: Rng): Generator[] {
  return gens
    .map((g) => ({ g, key: rng.next() ** (1 / (g.weight ?? 1)) }))
    .sort((a, b) => b.key - a.key)
    .map((x) => x.g);
}

function pickBankItem(bank: BankItem[], level: Difficulty, seen: Record<string, number>, exclude: Set<string>, rng: Rng): BankItem {
  let pool = bank.filter((b) => !exclude.has(b.id));
  if (!pool.length) pool = bank;
  let best = pool[0];
  let bestScore = Infinity;
  for (const it of pool) {
    // prefer: not seen often, matching difficulty; a little randomness for variety
    const score = (seen[it.id] ?? 0) + Math.abs(it.difficulty - level) * 1.5 + rng.next() * 0.9;
    if (score < bestScore) {
      best = it;
      bestScore = score;
    }
  }
  return best;
}

export interface PickOptions {
  rng: Rng;
  /** how often each bank item was answered (least-seen first) */
  seen?: Record<string, number>;
  /** bank ids already used in this run */
  exclude?: Set<string>;
}

/** One question per entry of `levels`, mixing generated and curated questions as configured for the section. */
export function pickQuestions(section: SectionId, levels: Difficulty[], opts: PickOptions): Question[] {
  const { rng } = opts;
  const seen = opts.seen ?? {};
  const exclude = opts.exclude ?? new Set<string>();
  const bank = BANKS[section];
  const gens = generatorsFor(section);
  const n = levels.length;
  const share = gens.length === 0 ? 0 : bank.length === 0 ? 1 : GEN_SHARE[section];
  let nGen = share >= 1 ? n : share <= 0 ? 0 : Math.round(n * share + (rng.next() - 0.5));
  nGen = Math.max(0, Math.min(n, nGen));
  const useGen = rng.shuffle(levels.map((_, i) => i < nGen));
  let bag: Generator[] = [];
  return levels.map((level, i) => {
    if (useGen[i]) {
      if (!bag.length) bag = weightedOrder(gens, rng);
      const g = bag.shift()!;
      const d = g.difficulties.includes(level) ? level : g.difficulties[g.difficulties.length - 1];
      return g.generate(rng.seed(), d);
    }
    const item = pickBankItem(bank, level, seen, exclude, rng);
    exclude.add(item.id);
    return fromBank(item, section, rng.seed());
  });
}

/** Difficulty mix under exam conditions: ~25 % Basics, ~50 % Profi, ~25 % Experte – shuffled. */
export function examLevels(n: number, rng: Rng): Difficulty[] {
  const n1 = Math.round(n * 0.25);
  const n3 = Math.round(n * 0.25);
  const arr: Difficulty[] = [
    ...Array<Difficulty>(n1).fill(1),
    ...Array<Difficulty>(n - n1 - n3).fill(2),
    ...Array<Difficulty>(n3).fill(3),
  ];
  return rng.shuffle(arr);
}

/** The daily challenge: 5 mixed questions, identical for the whole day. */
export function buildDaily(day: string, version: 'A' | 'B' | 'AB'): Question[] {
  const rng = new Rng(hashString(`daily:${day}:${version}`));
  const secs = rng.shuffle(sectionsForVersion(version));
  const levels: Difficulty[] = [1, 2, 2, 2, 3];
  const exclude = new Set<string>();
  return levels.map((lv, i) => pickQuestions(secs[i % secs.length], [lv], { rng, exclude })[0]);
}
