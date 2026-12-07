import { Rng } from '../../lib/rng';
import { fmtFlex, fmtNum } from '../../lib/format';
import type { ErrorTag } from '../tags';
import type { Difficulty, Generator, NumericQuestion, SingleQuestion } from '../types';
import { base, isInt, textOptions } from './util';

const P = 'problem' as const;

/* ======================= scheduling with constraints ======================= */

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const DAY_DE = ['Mo', 'Di', 'Mi', 'Do', 'Fr'];

interface Constraint {
  text: string;
  test: (pos: number[]) => boolean;
  type: 'on' | 'next' | 'edge' | 'gap' | 'before' | 'notadj' | 'noton' | 'after';
}

export function permutations(n: number): number[][] {
  if (n === 1) return [[0]];
  const out: number[][] = [];
  for (const p of permutations(n - 1)) {
    for (let i = 0; i <= p.length; i++) out.push([...p.slice(0, i), n - 1, ...p.slice(i)]);
  }
  return out;
}

/** pos[item] = day index; returns all assignments satisfying every constraint */
export function solveSchedule(n: number, cons: Constraint[]): number[][] {
  return permutations(n).filter((pos) => cons.every((c) => c.test(pos)));
}

const SCHED_CTX = [
  {
    intro: (items: string[], last: string) =>
      `A consultant must hold one client workshop per day from Monday to ${last}, with ${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}. The following rules apply:`,
    items: ['Arcadia', 'Borealis', 'Cobalt', 'Dynamo', 'Ember'],
    noun: (x: string) => `the ${x} workshop`,
    Noun: (x: string) => `The ${x} workshop`,
  },
  {
    intro: (items: string[], last: string) =>
      `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]} each present their findings on a different day, Monday to ${last}. The following rules apply:`,
    items: ['Anna', 'Ben', 'Chloé', 'David', 'Elif'],
    noun: (x: string) => x,
    Noun: (x: string) => x,
  },
];

function scheduleQ(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  const ctx = rng.pick(SCHED_CTX);
  const n = d === 1 ? 4 : 5;
  const items = ctx.items.slice(0, n);
  const days = DAYS.slice(0, n);
  const sol = rng.shuffle([...Array(n).keys()]); // sol[item] = day
  const A = (i: number) => ctx.Noun(items[i]);
  const a = (i: number) => ctx.noun(items[i]);
  const pool: Constraint[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      if (sol[i] < sol[j]) pool.push({ type: 'before', text: `${A(i)} is earlier in the week than ${a(j)}.`, test: (p) => p[i] < p[j] });
      if (sol[j] === sol[i] + 1) pool.push({ type: 'next', text: `${A(j)} is on the day immediately after ${a(i)}.`, test: (p) => p[j] === p[i] + 1 });
      if (i < j && Math.abs(sol[i] - sol[j]) > 1)
        pool.push({ type: 'notadj', text: `${A(i)} and ${a(j)} are not on consecutive days.`, test: (p) => Math.abs(p[i] - p[j]) > 1 });
      const gap = Math.abs(sol[i] - sol[j]) - 1;
      if (i < j && gap >= 1)
        pool.push({ type: 'gap', text: `There ${gap === 1 ? 'is exactly one day' : `are exactly ${gap} days`} between ${a(i)} and ${a(j)}.`, test: (p) => Math.abs(p[i] - p[j]) - 1 === gap });
    }
    if (d < 3) pool.push({ type: 'on', text: `${A(i)} is on ${days[sol[i]]}.`, test: (p) => p[i] === sol[i] });
    for (let k = 0; k < n; k++) if (k !== sol[i]) pool.push({ type: 'noton', text: `${A(i)} is not on ${days[k]}.`, test: (p) => p[i] !== k });
    if (sol[i] === 0 || sol[i] === n - 1) pool.push({ type: 'edge', text: `${A(i)} is either on ${days[0]} or on ${days[n - 1]}.`, test: (p) => p[i] === 0 || p[i] === n - 1 });
    if (sol[i] >= 2) {
      const k = rng.int(0, sol[i] - 1);
      pool.push({ type: 'after', text: `${A(i)} is later than ${days[k]}.`, test: (p) => p[i] > k });
    }
  }
  // prefer informative but not trivial rules
  const weight: Record<Constraint['type'], number> = { next: 4, gap: 3, before: 3, notadj: 2, edge: 2, after: 2, noton: 1, on: 1 };
  const ordered = pool
    .map((c) => ({ c, key: rng.next() * weight[c.type] }))
    .sort((x, y) => y.key - x.key)
    .map((x) => x.c);
  let chosen: Constraint[] = [];
  let count = permutations(n).length;
  let ons = 0;
  for (const c of ordered) {
    if (c.type === 'on' && ons >= 1) continue;
    const next = solveSchedule(n, [...chosen, c]).length;
    if (next < count) {
      chosen.push(c);
      count = next;
      if (c.type === 'on') ons++;
    }
    if (count === 1) break;
  }
  // minimise: drop rules that are not needed for uniqueness
  for (const c of rng.shuffle(chosen)) {
    const without = chosen.filter((x) => x !== c);
    if (solveSchedule(n, without).length === 1) chosen = without;
  }
  chosen = rng.shuffle(chosen);
  const solution = solveSchedule(n, chosen)[0];
  const order = [...Array(n).keys()].sort((x, y) => solution[x] - solution[y]);
  const lineup = order.map((i) => `${DAY_DE[solution[i]]} ${items[i]}`).join(' · ');
  const stated = new Set(chosen.filter((c) => c.type === 'on').map((c) => c.text));
  const candidates = [...Array(n).keys()].filter((i) => !stated.has(`${A(i)} is on ${days[solution[i]]}.`));
  const askDay = rng.chance(0.5);
  const b0 = base('ps-sched', P, 'schedule', seed, d);
  const prio: Constraint['type'][] = ['on', 'next', 'edge', 'gap', 'after', 'before', 'notadj', 'noton'];
  const start = chosen.slice().sort((x, y) => prio.indexOf(x.type) - prio.indexOf(y.type))[0];
  const common = {
    context: ctx.intro(items, days[n - 1]),
    visual: { kind: 'list' as const, title: 'Rules', items: chosen.map((c) => c.text) },
    explanation: `Startpunkt: „${start.text}“ Daraus folgt eindeutig: ${lineup}.`,
    trap: 'Falle: Planlos probieren. Mit der restriktivsten Regel (fester Tag, „direkt danach“, Rand) starten und dann eliminieren.',
    defaultTag: 'constraint-missed' as ErrorTag,
    meta: { solution, n },
  };
  if (askDay) {
    const i = rng.pick(candidates.length ? candidates : [0]);
    const { options, answer } = textOptions(
      rng,
      days[solution[i]],
      days.filter((x) => x !== days[solution[i]]).map((x) => ({ text: x, tag: 'constraint-missed' as ErrorTag })),
      n,
      days,
    );
    return { ...b0, ...common, type: 'single', prompt: `On which day is ${a(i)}?`, options, answer, meta: { ...common.meta, item: i } };
  }
  const dayIdx = rng.int(0, n - 1);
  const who = order[dayIdx];
  const { options, answer } = textOptions(
    rng,
    items[who],
    items.filter((x) => x !== items[who]).map((x) => ({ text: x, tag: 'constraint-missed' as ErrorTag })),
    n,
    items,
  );
  return {
    ...b0,
    ...common,
    type: 'single',
    prompt: ctx.items[0] === 'Arcadia' ? `Which client's workshop is on ${days[dayIdx]}?` : `Who presents on ${days[dayIdx]}?`,
    options,
    answer,
    meta: { ...common.meta, day: dayIdx },
  };
}

/* ======================= rule priority ======================= */

interface Rule<C> {
  text: string;
  de: string;
  outcome: string;
  test: (c: C) => boolean;
}
interface Domain<C> {
  intro: string;
  prompt: string;
  fallback: string;
  rules: Rule<C>[];
  gen: (rng: Rng) => C;
  describe: (c: C) => string;
}

interface Parcel {
  kg: number;
  dest: 'domestic' | 'island' | 'abroad';
  express: boolean;
  fragile: boolean;
  value: number;
}
const SHIPPING: Domain<Parcel> = {
  intro: 'A warehouse assigns every parcel to exactly one shipping method. The rules are checked in the order listed and the first rule that applies decides. If no rule applies, the parcel goes by standard post.',
  prompt: 'How is this parcel shipped?',
  fallback: 'Standard post',
  rules: [
    { text: 'Parcels over 20 kg go by freight forwarder.', de: 'über 20 kg', outcome: 'Freight forwarder', test: (c) => c.kg > 20 },
    { text: 'Parcels to island addresses go by ferry courier.', de: 'Insel', outcome: 'Ferry courier', test: (c) => c.dest === 'island' },
    { text: 'Parcels going abroad go by international post.', de: 'Ausland', outcome: 'International post', test: (c) => c.dest === 'abroad' },
    { text: 'Express parcels go by air courier.', de: 'Express', outcome: 'Air courier', test: (c) => c.express },
    { text: 'Fragile parcels go by specialist courier.', de: 'zerbrechlich', outcome: 'Specialist courier', test: (c) => c.fragile },
    { text: 'Parcels worth more than €1,000 go by insured courier.', de: 'Wert > €1,000', outcome: 'Insured courier', test: (c) => c.value > 1000 },
  ],
  gen: (rng) => ({
    kg: rng.pick([2, 4, 8, 12, 18, 24, 35]),
    dest: rng.pick(['domestic', 'domestic', 'island', 'abroad'] as const),
    express: rng.chance(0.5),
    fragile: rng.chance(0.45),
    value: rng.pick([150, 400, 800, 1200, 2500]),
  }),
  describe: (c) =>
    `Parcel: ${c.kg} kg, worth €${fmtNum(c.value)}, ${c.fragile ? 'fragile' : 'not fragile'}, ${c.express ? 'express' : 'standard speed'}, going to ${
      c.dest === 'domestic' ? 'a domestic mainland address' : c.dest === 'island' ? 'a domestic island address' : 'an address abroad'
    }.`,
};

interface Expense {
  amount: number;
  cat: 'travel' | 'software' | 'client event' | 'office supplies';
  budgeted: boolean;
  intl: boolean;
}
const EXPENSES: Domain<Expense> = {
  intro: 'Every expense needs exactly one approver. The rules are checked in the order listed and the first rule that applies decides. If no rule applies, the line manager approves.',
  prompt: 'Who must approve this expense?',
  fallback: 'Line manager',
  rules: [
    { text: 'Expenses above €10,000 are approved by the CFO.', de: 'über €10,000', outcome: 'CFO', test: (c) => c.amount > 10000 },
    { text: 'Client events are approved by a partner.', de: 'Kundenevent', outcome: 'Partner', test: (c) => c.cat === 'client event' },
    { text: 'Software purchases are approved by the IT lead.', de: 'Software', outcome: 'IT lead', test: (c) => c.cat === 'software' },
    { text: 'Expenses outside the budget are approved by the finance controller.', de: 'nicht budgetiert', outcome: 'Finance controller', test: (c) => !c.budgeted },
    { text: 'International travel is approved by the travel desk.', de: 'Auslandsreise', outcome: 'Travel desk', test: (c) => c.cat === 'travel' && c.intl },
  ],
  gen: (rng) => {
    const cat = rng.pick(['travel', 'software', 'client event', 'office supplies'] as const);
    return { amount: rng.pick([450, 1800, 4200, 7500, 12000, 18500]), cat, budgeted: rng.chance(0.5), intl: cat === 'travel' && rng.chance(0.7) };
  },
  describe: (c) =>
    `Expense: €${fmtNum(c.amount)} for ${c.cat === 'travel' ? (c.intl ? 'an international business trip' : 'a domestic business trip') : c.cat === 'software' ? 'software licences' : c.cat === 'client event' ? 'a client event' : 'office supplies'}, ${c.budgeted ? 'within' : 'not in'} the approved budget.`,
};

interface Ticket {
  security: boolean;
  vip: boolean;
  lang: 'English' | 'French' | 'German';
  topic: 'billing' | 'technical' | 'other';
  hours: number;
}
const TICKETS: Domain<Ticket> = {
  intro: 'A help desk routes every ticket to exactly one team. The rules are checked in the order listed and the first rule that applies decides. If no rule applies, the ticket goes to first-level support.',
  prompt: 'Where is this ticket routed?',
  fallback: 'First-level support',
  rules: [
    { text: 'Tickets reporting a security issue go to the security team.', de: 'Sicherheit', outcome: 'Security team', test: (c) => c.security },
    { text: 'Tickets from VIP customers go to the key account desk.', de: 'VIP', outcome: 'Key account desk', test: (c) => c.vip },
    { text: 'Tickets written in French go to the Geneva hub.', de: 'Französisch', outcome: 'Geneva hub', test: (c) => c.lang === 'French' },
    { text: 'Billing tickets go to the finance desk.', de: 'Rechnung', outcome: 'Finance desk', test: (c) => c.topic === 'billing' },
    { text: 'Tickets open for more than 48 hours go to the escalation team.', de: 'über 48 h offen', outcome: 'Escalation team', test: (c) => c.hours > 48 },
  ],
  gen: (rng) => ({
    security: rng.chance(0.3),
    vip: rng.chance(0.45),
    lang: rng.pick(['English', 'French', 'German'] as const),
    topic: rng.pick(['billing', 'technical', 'other'] as const),
    hours: rng.pick([3, 12, 30, 52, 70]),
  }),
  describe: (c) =>
    `Ticket: written in ${c.lang}, ${c.topic === 'billing' ? 'about an invoice' : c.topic === 'technical' ? 'about a technical fault' : 'a general question'}, from a ${c.vip ? 'VIP' : 'regular'} customer, open for ${c.hours} hours, ${c.security ? 'reports a security issue' : 'no security issue'}.`,
};

function rulesQ(seed: number, d: Difficulty): SingleQuestion {
  const rng = new Rng(seed);
  const domain = rng.pick([SHIPPING, EXPENSES, TICKETS] as Domain<unknown>[]);
  const k = d === 1 ? 3 : d === 2 ? 4 : 5;
  let rules: Rule<unknown>[] = [];
  let cs: unknown = null;
  for (let tries = 0; tries < 500; tries++) {
    rules = rng.sample(domain.rules, Math.min(k, domain.rules.length));
    const c = domain.gen(rng);
    const hits = rules.map((r) => r.test(c));
    const nHits = hits.filter(Boolean).length;
    const first = hits.indexOf(true);
    const ok = d === 1 ? nHits === 2 : d === 2 ? nHits >= 2 && nHits <= 3 && first >= 1 : nHits >= 3 && first >= 1;
    if (ok) {
      cs = c;
      break;
    }
  }
  if (cs === null) {
    // fallback: accept any case with at least one hit
    for (;;) {
      const c = domain.gen(rng);
      if (rules.some((r) => r.test(c))) {
        cs = c;
        break;
      }
    }
  }
  const c = cs;
  const hits = rules.map((r) => r.test(c));
  const first = hits.indexOf(true);
  const correct = rules[first].outcome;
  const later = rules.filter((_, i) => hits[i] && i > first).map((r) => ({ text: r.outcome, tag: 'rule-order' as ErrorTag }));
  const misses = rules.filter((_, i) => !hits[i]).map((r) => ({ text: r.outcome, tag: 'constraint-missed' as ErrorTag }));
  const { options, answer } = textOptions(rng, correct, [...later, { text: domain.fallback, tag: 'constraint-missed' as ErrorTag }, ...rng.shuffle(misses)]);
  const trail = rules
    .slice(0, first + 1)
    .map((r, i) => `Regel ${i + 1} (${r.de}) ${hits[i] ? '✓' : '✗'}`)
    .join(' · ');
  const laterText = later.length ? ` ${later.length === 1 ? 'Eine spätere Regel passt' : 'Spätere Regeln passen'} auch, zählt aber nicht.` : '';
  return {
    ...base('ps-rules', P, 'rules', seed, d),
    type: 'single',
    context: `${domain.intro}\n\n${domain.describe(c)}`,
    visual: { kind: 'list', title: 'Rules (in order)', items: rules.map((r) => r.text) }, // the list view numbers the rules itself
    prompt: domain.prompt,
    options,
    answer,
    explanation: `${trail} → ${correct}.${laterText}`,
    trap: 'Falle: Nicht die „passendste“ Regel wählen, sondern die ERSTE, die zutrifft – die Reihenfolge ist die Priorität.',
    defaultTag: 'rule-order',
    meta: { first, hits: hits.map(String) },
  };
}

/* ======================= rates & times (short numeric answers) ======================= */

function rateQ(seed: number, d: Difficulty): NumericQuestion {
  const q = rateRaw(seed, d);
  // a "typical wrong answer" that happens to equal the right one would mislabel a correct entry
  const wrongGuesses = (q.wrongGuesses ?? []).filter((g) => Number.isFinite(g.value) && Math.abs(g.value - q.answer) > q.tolerance + 1e-9);
  return { ...q, wrongGuesses };
}

function rateRaw(seed: number, d: Difficulty): NumericQuestion {
  const rng = new Rng(seed);
  const b0 = base('ps-rate', P, 'rate', seed, d);
  if (d === 1) {
    if (rng.chance(0.5)) {
      const a = rng.step(20, 90, 10);
      const b = rng.step(20, 120, 10);
      const h = rng.int(3, 15);
      const N = (a + b) * h;
      return {
        ...b0,
        type: 'numeric',
        context: `Machine A fills ${a} boxes per hour and machine B fills ${b} boxes per hour. Both run at the same time.`,
        prompt: `How many hours do they need together to fill ${fmtNum(N)} boxes?`,
        answer: h,
        tolerance: 0.01,
        unit: 'hours',
        wrongGuesses: [
          { value: N / a, tag: 'constraint-missed' },
          { value: N / ((a + b) / 2), tag: 'simple-average' },
        ],
        explanation: `Gemeinsame Rate: ${a} + ${b} = ${a + b} pro Stunde. ${fmtNum(N)} / ${a + b} = ${h} Stunden.`,
        trap: 'Falle: Raten addieren, nicht die Zeiten. Zwei Maschinen zusammen sind schneller als jede allein.',
        defaultTag: 'calc-slip',
        meta: { a, b, N, answer: h },
      };
    }
    const caps = rng.sample([20, 25, 30, 35, 40, 45, 50, 55, 60], 3);
    const h = rng.pick([6, 7, 8, 10]);
    const min = Math.min(...caps);
    return {
      ...b0,
      type: 'numeric',
      context: `A production line has three consecutive steps with capacities of ${caps[0]}, ${caps[1]} and ${caps[2]} units per hour. Every unit passes through all three steps.`,
      prompt: `How many finished units can the line produce in a ${h}-hour shift?`,
      answer: min * h,
      tolerance: 0.01,
      unit: 'units',
      wrongGuesses: [
        { value: Math.max(...caps) * h, tag: 'constraint-missed' },
        { value: Math.round(((caps[0] + caps[1] + caps[2]) / 3) * h), tag: 'simple-average' },
      ],
      explanation: `Der Engpass bestimmt den Durchsatz: min(${caps.join(', ')}) = ${min} pro Stunde × ${h} = ${min * h}.`,
      trap: 'Falle: Nicht den Durchschnitt oder die schnellste Stufe nehmen – die langsamste Stufe (Engpass) begrenzt alles.',
      defaultTag: 'constraint-missed',
      meta: { caps, h, answer: min * h },
    };
  }
  if (d === 2) {
    const a = rng.step(40, 200, 10);
    const b = rng.step(60, 240, 10);
    const s = rng.int(1, 3);
    const t = s + rng.int(2, 6);
    const N = a * t + b * (t - s);
    return {
      ...b0,
      type: 'numeric',
      context: `Machine A produces ${a} units per hour. Machine B produces ${b} units per hour but needs ${s} hour${s > 1 ? 's' : ''} of set-up before it can start producing. Both are switched on at the same time.`,
      prompt: `After how many hours are ${fmtNum(N)} units finished?`,
      answer: t,
      tolerance: 0.01,
      unit: 'hours',
      wrongGuesses: [
        { value: N / (a + b), tag: 'setup-time' },
        { value: N / (a + b) + s, tag: 'setup-time' },
        { value: N / a, tag: 'constraint-missed' },
      ],
      explanation: `In den ersten ${s} h nur A: ${a * s} Stück. Rest ${fmtNum(N - a * s)} / (${a} + ${b}) = ${t - s} h. Gesamt: ${s} + ${t - s} = ${t} Stunden.`,
      trap: 'Falle: Die Rüstzeit ignorieren oder einfach addieren. Während B rüstet, produziert A schon allein.',
      defaultTag: 'setup-time',
      meta: { a, b, s, N, answer: t },
    };
  }
  if (rng.chance(0.5)) {
    const c = rng.int(3, 6);
    const p = rng.step(40, 90, 5);
    const inflow = rng.step(30, Math.max(30, c * p - 40), 10);
    const k = rng.int(2, 4);
    const m = rng.int(2, 6);
    const r1 = c * p - inflow;
    const r2 = (c + 1) * p - inflow;
    const B = r1 * k + r2 * m;
    return {
      ...b0,
      type: 'numeric',
      context: `A claims team has a backlog of ${fmtNum(B)} claims. ${c} clerks each process ${p} claims per day, and ${inflow} new claims arrive every day. After ${k} days, one additional clerk joins with the same productivity.`,
      prompt: 'After how many days in total is the backlog cleared?',
      answer: k + m,
      tolerance: 0.01,
      unit: 'days',
      wrongGuesses: [
        { value: B / (c * p), tag: 'constraint-missed' },
        { value: B / r1, tag: 'constraint-missed' },
        { value: B / r2, tag: 'constraint-missed' },
      ],
      explanation: `Netto-Abbau zuerst ${c} × ${p} − ${inflow} = ${r1}/Tag: nach ${k} Tagen ${fmtNum(r1 * k)} weg, Rest ${fmtNum(B - r1 * k)}. Dann ${c + 1} × ${p} − ${inflow} = ${r2}/Tag → ${m} Tage. Gesamt ${k + m}.`,
      trap: 'Falle: Den täglichen Zugang vergessen – entscheidend ist der NETTO-Abbau (Kapazität minus Neuzugang).',
      defaultTag: 'constraint-missed',
      meta: { B, c, p, inflow, k, answer: k + m },
    };
  }
  let a = 6;
  let b = 3;
  let j = 1;
  let minutes = 160;
  for (let tries = 0; tries < 200; tries++) {
    const a0 = rng.pick([2, 3, 4, 5, 6, 8, 10, 12]);
    const b0_ = rng.pick([2, 3, 4, 5, 6, 8, 10, 12]);
    const j0 = rng.pick([0.5, 1, 1.5, 2]);
    if (j0 >= a0) continue;
    const t = j0 + (1 - j0 / a0) / (1 / a0 + 1 / b0_);
    if (isInt(t * 60)) {
      a = a0;
      b = b0_;
      j = j0;
      minutes = Math.round(t * 60);
      break;
    }
  }
  const together = (a * b) / (a + b);
  const jTxt = j === 1 ? '1 hour' : `${fmtFlex(j, 1)} hours`;
  return {
    ...b0,
    type: 'numeric',
    context: `Analyst A alone would need ${a} hours to finish a report; analyst B alone would need ${b} hours. A starts alone and B joins after ${jTxt}. From then on they work together.`,
    prompt: 'How many minutes after A started is the report finished?',
    answer: minutes,
    tolerance: 0.5,
    unit: 'minutes',
    wrongGuesses: [
      { value: together * 60, tag: 'setup-time' },
      { value: (j + together) * 60, tag: 'constraint-missed' },
    ],
    explanation: `Nach ${fmtFlex(j, 1)} h hat A ${fmtFlex(j / a, 3)} erledigt, Rest ${fmtFlex(1 - j / a, 3)}. Zusammen schaffen sie 1/${a} + 1/${b} = ${fmtFlex(1 / a + 1 / b, 3)} pro h → ${fmtFlex((1 - j / a) / (1 / a + 1 / b), 3)} h. Gesamt ${fmtFlex(minutes / 60, 3)} h = ${minutes} Minuten.`,
    trap: 'Falle: Mit Zeiten statt Raten rechnen. Arbeit = Rate × Zeit; Raten (Anteil pro Stunde) darf man addieren.',
    defaultTag: 'calc-slip',
    meta: { a, b, j, answer: minutes },
  };
}

export const PROBLEM_GENERATORS: Generator[] = [
  { id: 'ps-sched', section: P, kind: 'schedule', weight: 3, difficulties: [1, 2, 3], generate: scheduleQ },
  { id: 'ps-rules', section: P, kind: 'rules', weight: 3, difficulties: [1, 2, 3], generate: rulesQ },
  { id: 'ps-rate', section: P, kind: 'rate', weight: 3, difficulties: [1, 2, 3], generate: rateQ },
];
