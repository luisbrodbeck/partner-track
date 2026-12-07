/** Game rules & run engine: XP, combos, stars, mastery, streak with freeze, revenge queue, exam timers. */
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/lib/rng';
import { addDays, dateKey } from '../src/lib/date';
import { buildDaily, pickQuestions } from '../src/questions';
import { SECTIONS, SIMULATIONS } from '../src/questions/sections';
import type { Question } from '../src/questions/types';
import {
  EMPTY_STREAK,
  answerXp,
  comboMultiplier,
  displayStreak,
  levelInfo,
  levelUnlocked,
  mastery,
  recommendedLevel,
  registerGoal,
  roundStars,
  sumXp,
  titleFor,
  type StreakState,
} from '../src/game/progress';
import { advance, beginPart, checkAnswer, startProgress, submitAnswer, summarize, timeUp } from '../src/game/run';
import { buildRun, dueReviews, type BuildCtx } from '../src/game/build';
import { applyRun } from '../src/game/apply';
import { initialData, type GameData, type Response, type Run, type RunConfig, type RunProgress } from '../src/game/model';

/* ---------------- helpers ---------------- */

const T0 = new Date(2026, 11, 7, 12, 0, 0).getTime(); // Monday, local noon
const MIN = 60_000;
const DAY = 86_400_000;

function right(q: Question): Response {
  if (q.type === 'single') return { kind: 'single', index: q.answer };
  if (q.type === 'multi') return { kind: 'multi', indices: q.answers.slice() };
  return { kind: 'numeric', value: q.answer, raw: String(q.answer) };
}
function wrong(q: Question): Response {
  if (q.type === 'single') return { kind: 'single', index: (q.answer + 1) % q.options.length };
  if (q.type === 'multi') return { kind: 'multi', indices: [] };
  return { kind: 'numeric', value: q.answer + 1000, raw: String(q.answer + 1000) };
}
function ctxFor(d: GameData, now: number): BuildCtx {
  return { now, today: dateKey(new Date(now)), seen: d.seen, review: d.review, combo: 0, version: d.settings.version };
}
/** answers every question of a practice-like run; `pattern[i]` decides right/wrong, each after `ms` */
function play(run: Run, start: number, pattern: boolean[], ms = 10_000): { prog: RunProgress; end: number } {
  let p = startProgress(run, start);
  let t = start;
  let i = 0;
  while (p.phase !== 'done') {
    if (p.phase === 'part-intro') p = beginPart(run, p, t);
    const q = run.parts[p.part].items[p.index].q;
    t += ms;
    p = submitAnswer(run, p, pattern[i++] ? right(q) : wrong(q), t);
    if (p.phase === 'feedback') p = advance(run, p, t);
  }
  return { prog: p, end: t };
}
function finish(d: GameData, cfg: RunConfig, now: number, pattern: boolean[], seed = 1) {
  const run = buildRun(cfg, ctxFor(d, now), new Rng(seed));
  const { prog, end } = play(run, now, pattern);
  return { run, prog, ...applyRun(d, run, prog, end) };
}

/* ---------------- XP, levels, titles ---------------- */

describe('levels & titles', () => {
  it('needs 100 XP for level 2 and 40 more per further level', () => {
    expect(levelInfo(0)).toMatchObject({ level: 1, into: 0, need: 100 });
    expect(levelInfo(99).level).toBe(1);
    expect(levelInfo(100)).toMatchObject({ level: 2, into: 0, need: 140 });
    expect(levelInfo(240)).toMatchObject({ level: 3, into: 0, need: 180 });
    expect(levelInfo(-5).level).toBe(1);
  });
  it('climbs the career ladder from Intern to Partner', () => {
    expect(titleFor(1)).toBe('Intern');
    expect(titleFor(3)).toBe('Analyst');
    expect(titleFor(5)).toBe('Associate Consultant');
    expect(titleFor(11)).toBe('Consultant');
    expect(titleFor(19)).toBe('Manager');
    expect(titleFor(30)).toBe('Partner');
    expect(titleFor(99)).toBe('Partner');
  });
});

describe('answer XP & combos', () => {
  it('multiplier is x2 from 3 in a row and x3 from 6', () => {
    expect([0, 1, 2, 3, 5, 6, 12].map(comboMultiplier)).toEqual([1, 1, 1, 2, 2, 3, 3]);
  });
  it('adds speed bonus under 45 s, combo bonus and revenge bonus', () => {
    const base = { correct: true, difficulty: 2 as const, sprint: false, review: false };
    expect(answerXp({ ...base, ms: 30_000, comboAfter: 1 })).toEqual({ base: 15, speed: 5, combo: 0, revenge: 0 });
    expect(answerXp({ ...base, ms: 50_000, comboAfter: 1 }).speed).toBe(0);
    expect(sumXp(answerXp({ ...base, ms: 30_000, comboAfter: 3 }))).toBe(40); // (15+5) x2
    expect(sumXp(answerXp({ ...base, ms: 30_000, comboAfter: 6 }))).toBe(60); // (15+5) x3
    expect(answerXp({ ...base, ms: 30_000, comboAfter: 1, review: true }).revenge).toBe(10);
    expect(sumXp(answerXp({ ...base, correct: false, ms: 1, comboAfter: 0 }))).toBe(0);
  });
  it('sprint answers give less XP and no speed bonus', () => {
    expect(answerXp({ correct: true, difficulty: 1, ms: 2000, sprint: true, comboAfter: 1, review: false })).toEqual({ base: 4, speed: 0, combo: 0, revenge: 0 });
  });
});

describe('stars, mastery, unlocks', () => {
  it('rates a 5-question round', () => {
    const r = (correct: number) => roundStars({ sprint: false, level: 1, correct, total: 5 });
    expect([0, 1, 2, 3, 4, 5].map(r)).toEqual([0, 0, 1, 1, 2, 3]);
  });
  it('rates sprints by count, but needs 70 % accuracy for 2+ stars', () => {
    expect(roundStars({ sprint: true, level: 1, correct: 9, total: 10 })).toBe(3);
    expect(roundStars({ sprint: true, level: 1, correct: 9, total: 14 })).toBe(1);
    expect(roundStars({ sprint: true, level: 1, correct: 2, total: 2 })).toBe(0);
  });
  it('mastery is a difficulty-weighted hit rate over the last 25 answers', () => {
    expect(mastery([])).toBe(0);
    expect(mastery(Array(25).fill({ c: 1, d: 3 }))).toBe(1);
    expect(mastery(Array(25).fill({ c: 1, d: 1 }))).toBeCloseTo(0.7);
    expect(mastery([...Array(25).fill({ c: 0, d: 3 }), ...Array(25).fill({ c: 1, d: 3 })])).toBe(1);
    expect(mastery(Array(10).fill({ c: 1, d: 3 }))).toBeCloseTo(0.4);
  });
  it('unlocks the next level with 2 stars', () => {
    expect(levelUnlocked([0, 0, 0], 1)).toBe(true);
    expect(levelUnlocked([1, 0, 0], 2)).toBe(false);
    expect(levelUnlocked([2, 0, 0], 2)).toBe(true);
    expect(levelUnlocked([3, 1, 0], 3)).toBe(false);
    expect(recommendedLevel([3, 2, 0])).toBe(3);
    expect(recommendedLevel([1, 0, 0])).toBe(1);
  });
});

/* ---------------- streak ---------------- */

describe('daily streak with weekly freeze', () => {
  const mon = '2026-12-07';
  const goalOn = (s: StreakState, day: string) => registerGoal(s, day).streak;

  it('counts consecutive days', () => {
    let s = goalOn(EMPTY_STREAK, mon);
    s = goalOn(s, addDays(mon, 1));
    expect(s.count).toBe(2);
    expect(registerGoal(s, addDays(mon, 1)).extended).toBe(false); // same day twice
  });
  it('bridges one missed day per week with a freeze', () => {
    let s = goalOn(goalOn(EMPTY_STREAK, mon), addDays(mon, 1)); // Mon, Tue
    s = goalOn(s, addDays(mon, 3)); // Wed missed → freeze
    expect(s.count).toBe(3);
    expect(s.freezes).toEqual([addDays(mon, 2)]);
    s = goalOn(s, addDays(mon, 5)); // Fri missed, freeze of this week already used
    expect(s.count).toBe(1);
    expect(s.best).toBe(3);
  });
  it('gets a new freeze in the next week', () => {
    let s = goalOn(EMPTY_STREAK, addDays(mon, 4)); // Fri
    s = goalOn(s, addDays(mon, 5)); // Sat; Sun missed below
    s = goalOn(s, addDays(mon, 7)); // next Mon
    expect(s.count).toBe(3);
    s = goalOn(s, addDays(mon, 9)); // Tue missed – but Sunday's freeze belonged to last week
    expect(s.count).toBe(4);
  });
  it('shows 0 once the streak is broken', () => {
    const s = goalOn(EMPTY_STREAK, mon);
    expect(displayStreak(s, addDays(mon, 1))).toBe(1);
    expect(displayStreak(s, addDays(mon, 2))).toBe(1); // one missed day, freeze available
    expect(displayStreak(s, addDays(mon, 3))).toBe(0); // two missed days in one week
  });
});

/* ---------------- answer checking ---------------- */

describe('checkAnswer', () => {
  const base = { id: 'x', ref: { src: 'bank', id: 'x' } as const, section: 'data' as const, difficulty: 1 as const, kind: 'k', prompt: 'p', explanation: 'e', trap: 't' };
  it('single choice uses the option tag', () => {
    const q: Question = { ...base, type: 'single', options: [{ text: 'a' }, { text: 'b', tag: 'pp-vs-percent' }], answer: 0 };
    expect(checkAnswer(q, { kind: 'single', index: 0 })).toEqual({ correct: true, tag: null });
    expect(checkAnswer(q, { kind: 'single', index: 1 })).toEqual({ correct: false, tag: 'pp-vs-percent' });
    expect(checkAnswer(q, null)).toEqual({ correct: false, tag: 'timeout' });
  });
  it('multi select must match exactly', () => {
    const q: Question = { ...base, type: 'multi', options: [{ text: 'a' }, { text: 'b' }, { text: 'c' }], answers: [0, 2] };
    expect(checkAnswer(q, { kind: 'multi', indices: [2, 0] }).correct).toBe(true);
    expect(checkAnswer(q, { kind: 'multi', indices: [0] })).toEqual({ correct: false, tag: 'missed-statement' });
    expect(checkAnswer(q, { kind: 'multi', indices: [0, 1, 2] })).toEqual({ correct: false, tag: 'unsupported-claim' });
  });
  it('numeric answers respect tolerance and recognise typical wrong results', () => {
    const q: Question = { ...base, type: 'numeric', answer: 5.6, tolerance: 0.05, wrongGuesses: [{ value: 4.8, tag: 'setup-time' }] };
    expect(checkAnswer(q, { kind: 'numeric', value: 5.62, raw: '5.62' }).correct).toBe(true);
    expect(checkAnswer(q, { kind: 'numeric', value: 4.8, raw: '4.8' })).toEqual({ correct: false, tag: 'setup-time' });
    expect(checkAnswer(q, { kind: 'numeric', value: 7, raw: '7' })).toEqual({ correct: false, tag: 'calc-slip' });
  });
});

/* ---------------- runs ---------------- */

describe('practice round', () => {
  it('has 5 questions with feedback and ends after the last one', () => {
    const d = initialData();
    const run = buildRun({ mode: 'practice', section: 'numerical', level: 2 }, ctxFor(d, T0), new Rng(3));
    expect(run.parts).toHaveLength(1);
    expect(run.parts[0].items).toHaveLength(5);
    expect(run.feedback).toBe(true);
    for (const it of run.parts[0].items) expect(it.q.difficulty).toBe(2);
    let p = startProgress(run, T0);
    p = submitAnswer(run, p, right(run.parts[0].items[0].q), T0 + 5000);
    expect(p.phase).toBe('feedback');
    expect(p.answers[0]).toMatchObject({ correct: true, ms: 5000 });
    // answering twice while the feedback is shown is ignored
    expect(submitAnswer(run, p, right(run.parts[0].items[0].q), T0 + 6000)).toBe(p);
    p = advance(run, p, T0 + 9000);
    expect(p).toMatchObject({ index: 1, phase: 'question', qStart: T0 + 9000 });
  });

  it('awards XP, stars, unlocks and badges for a perfect first round', () => {
    const { data, outcome } = finish(initialData(), { mode: 'practice', section: 'numerical', level: 1 }, T0, [true, true, true, true, true]);
    // 5 x 10 base, 5 x 5 speed, combo x2 on answers 3–5: 3 x 15, 3 stars x 5
    expect(outcome.xpLines).toEqual([
      { label: 'Richtige Antworten', xp: 50 },
      { label: 'Tempo-Bonus (< 45 s)', xp: 25 },
      { label: 'Combo-Bonus', xp: 45 },
      { label: '3 Sterne', xp: 15 },
    ]);
    expect(data.xp).toBe(135);
    expect(outcome.levelAfter).toBe(2);
    expect(outcome.summary.perfect).toBe(true);
    expect(outcome.unlockedLevel).toBe(2);
    expect(data.sections.numerical.stars).toEqual([3, 0, 0]);
    expect(data.sections.numerical.recent).toHaveLength(5);
    expect(outcome.newBadges).toEqual(expect.arrayContaining(['first-round', 'perfect', 'fast-40']));
    expect(data.combo.n).toBe(5);
    expect(data.bestCombo).toBe(5);
    expect(data.review).toHaveLength(0);
  });

  it('carries the combo into the next round', () => {
    const first = finish(initialData(), { mode: 'practice', section: 'numerical', level: 1 }, T0, [true, true, true, true, true]);
    const d = first.data;
    const run = buildRun({ mode: 'practice', section: 'numerical', level: 1 }, { ...ctxFor(d, T0 + MIN), combo: d.combo.n }, new Rng(9));
    const { prog } = play(run, T0 + MIN, [true, false, true, true, true]);
    expect(prog.answers.map((a) => a.comboAfter)).toEqual([6, 0, 1, 2, 3]);
    expect(prog.maxCombo).toBe(6);
  });

  it('reaching the daily goal extends the streak and gives bonus XP', () => {
    let d = initialData();
    d.settings.dailyGoal = 2;
    d = finish(d, { mode: 'practice', section: 'critical', level: 1 }, T0, [true, false, true, false, true]).data;
    expect(d.streak.count).toBe(0);
    const r = finish(d, { mode: 'practice', section: 'critical', level: 1 }, T0 + 10 * MIN, [true, true, true, true, true], 2);
    expect(r.outcome.goalReached).toBe(true);
    expect(r.outcome.streakExtended).toBe(true);
    expect(r.outcome.xpLines).toContainEqual({ label: 'Tagesziel erreicht', xp: 25 });
    expect(r.data.streak.count).toBe(1);
    expect(r.data.days[dateKey(new Date(T0))].rounds).toBe(2);
  });
});

describe('Fehler-Rache (revenge queue)', () => {
  it('a wrong answer returns after 10 minutes, then with new numbers after 2 days', () => {
    const cfg: RunConfig = { mode: 'practice', section: 'numerical', level: 1 };
    let r = finish(initialData(), cfg, T0, [false, true, true, true, true]);
    expect(r.data.review).toHaveLength(1);
    const item = r.data.review[0];
    expect(item).toMatchObject({ box: 1, section: 'numerical' });
    expect(dueReviews(r.data.review, T0 + 5 * MIN)).toHaveLength(0);
    expect(dueReviews(r.data.review, T0 + 11 * MIN)).toHaveLength(1);

    // round 2: the old question sneaks in and is answered correctly → box 2
    const run2 = buildRun(cfg, ctxFor(r.data, T0 + 11 * MIN), new Rng(5));
    const revIdx = run2.parts[0].items.findIndex((it) => it.reviewKey === item.key);
    expect(revIdx).toBeGreaterThan(0);
    expect(run2.parts[0].items[revIdx].q.id).toBe(item.key); // same question
    const p2 = play(run2, T0 + 11 * MIN, [true, true, true, true, true]);
    r = { ...r, ...applyRun(r.data, run2, p2.prog, p2.end) };
    expect(r.outcome.revengeCorrect).toBe(1);
    expect(r.outcome.xpLines).toContainEqual({ label: 'Revanche-Bonus', xp: 10 });
    expect(r.data.review[0]).toMatchObject({ key: item.key, box: 2 });

    // revenge round after 2 days: new numbers, correct → avenged & removed
    const later = T0 + 2 * DAY + 20 * MIN;
    const run3 = buildRun({ mode: 'review' }, ctxFor(r.data, later), new Rng(8));
    expect(run3.parts[0].items).toHaveLength(1);
    const q3 = run3.parts[0].items[0].q;
    expect(q3.ref.src).toBe('gen');
    expect(q3.id).not.toBe(item.key); // variant with a new seed
    const p3 = play(run3, later, [true]);
    const r3 = applyRun(r.data, run3, p3.prog, p3.end);
    expect(r3.outcome.avenged).toBe(1);
    expect(r3.data.review).toHaveLength(0);
    expect(r3.data.counters.avenged).toBe(1);
  });
});

describe('exam conditions (boss & simulation)', () => {
  it('boss: no feedback, no combo, timer fills unanswered questions', () => {
    const d = initialData();
    const run = buildRun({ mode: 'boss', section: 'numerical' }, ctxFor(d, T0), new Rng(11));
    const n = SECTIONS.numerical.boss.questions;
    expect(run.feedback).toBe(false);
    expect(run.parts[0].items).toHaveLength(n);
    expect(run.parts[0].limitMs).toBe(SECTIONS.numerical.boss.minutes * MIN);
    let p = startProgress(run, T0);
    expect(p.phase).toBe('part-intro');
    p = beginPart(run, p, T0 + 1000);
    expect(p.deadline).toBe(T0 + 1000 + run.parts[0].limitMs!);
    for (let i = 0; i < 3; i++) p = submitAnswer(run, p, right(run.parts[0].items[p.index].q), T0 + 2000 + i * 30_000);
    expect(p.phase).toBe('question');
    expect(p.index).toBe(3);
    expect(p.answers.every((a) => a.xp.combo === 0)).toBe(true);
    p = timeUp(run, p, p.deadline!);
    expect(p.phase).toBe('done');
    expect(p.answers).toHaveLength(n);
    const s = summarize(run, p);
    expect(s).toMatchObject({ total: n, correct: 3, answered: 3 });
    expect(s.bossWon).toBe(false);
    expect(p.answers.slice(3).every((a) => a.tag === 'timeout' && a.response === null)).toBe(true);
  });

  it('boss is won with 70 % and pays the boss bonus', () => {
    const d = initialData();
    const n = SECTIONS.critical.boss.questions;
    const pattern = Array.from({ length: n }, (_, i) => i < Math.ceil(n * 0.7));
    const { outcome, data } = finish(d, { mode: 'boss', section: 'critical' }, T0, pattern);
    expect(outcome.summary.bossWon).toBe(true);
    expect(outcome.xpLines).toContainEqual({ label: 'Boss besiegt', xp: 150 });
    expect(outcome.xpLines.some((l) => l.label === 'Combo-Bonus')).toBe(false);
    expect(data.sections.critical.bossWins).toBe(1);
    expect(outcome.newBadges).toContain('boss-1');
  });

  it.each(['A', 'B'] as const)('simulation %s mirrors the real test structure', (v) => {
    const run = buildRun({ mode: 'sim', version: v }, ctxFor(initialData(), T0), new Rng(21));
    expect(run.parts.map((p) => [p.section, p.items.length, p.limitMs])).toEqual(SIMULATIONS[v].parts.map((p) => [p.section, p.questions, p.minutes * MIN]));
    for (const part of run.parts) {
      const bankIds = part.items.filter((it) => it.q.ref.src === 'bank').map((it) => it.q.id);
      expect(new Set(bankIds).size).toBe(bankIds.length);
      if (part.section === 'business') expect(part.items.every((it) => it.q.type === 'single' && it.q.options.length === 2)).toBe(true);
      if (part.section === 'leadership') expect(part.items.every((it) => it.q.type === 'single' && it.q.options.length === 4)).toBe(true);
    }
    // time runs out in part 1 → part 2 intro
    let p = beginPart(run, startProgress(run, T0), T0);
    p = timeUp(run, p, p.deadline!);
    expect(p).toMatchObject({ part: 1, index: 0, phase: 'part-intro' });
    expect(p.answers).toHaveLength(run.parts[0].items.length);
  });

  it('a finished simulation counts as a full day goal and is recorded per section', () => {
    const run = buildRun({ mode: 'sim', version: 'A' }, ctxFor(initialData(), T0), new Rng(4));
    const total = run.parts.reduce((s, p) => s + p.items.length, 0);
    const { prog, end } = play(run, T0, Array.from({ length: total }, (_, i) => i % 2 === 0), 20_000);
    const { data, outcome } = applyRun(initialData(), run, prog, end);
    expect(outcome.goalReached).toBe(true);
    expect(data.sims).toHaveLength(1);
    expect(data.sims[0].parts.map((p) => p.section)).toEqual(['numerical', 'critical', 'data']);
    expect(data.sims[0].n).toBe(total);
    expect(outcome.xpLines).toContainEqual({ label: 'Simulation abgeschlossen', xp: 200 });
    expect(outcome.newBadges).toContain('sim-1');
  });
});

describe('sprint', () => {
  it('ends when the 60 s are up', () => {
    const run = buildRun({ mode: 'sprint', level: 1 }, ctxFor(initialData(), T0), new Rng(2));
    let p = startProgress(run, T0);
    expect(p.deadline).toBe(T0 + 60_000);
    p = submitAnswer(run, p, right(run.parts[0].items[0].q), T0 + 3000);
    p = advance(run, p, T0 + 3500);
    p = timeUp(run, p, T0 + 60_000);
    expect(p.phase).toBe('done');
    expect(summarize(run, p).total).toBe(1);
  });
});

describe('daily challenge & question picking', () => {
  it('is the same all day and different tomorrow', () => {
    const a = buildDaily('2026-12-07', 'AB');
    const b = buildDaily('2026-12-07', 'AB');
    const c = buildDaily('2026-12-08', 'AB');
    expect(a).toHaveLength(5);
    expect(a.map((q) => q.id)).toEqual(b.map((q) => q.id));
    expect(a.map((q) => q.id)).not.toEqual(c.map((q) => q.id));
    expect(new Set(a.map((q) => q.section)).size).toBeGreaterThanOrEqual(3);
  });
  it('only uses sections of the chosen test version', () => {
    for (let i = 0; i < 20; i++) {
      const day = addDays('2026-12-07', i);
      for (const q of buildDaily(day, 'B')) expect(['numerical', 'business', 'leadership', 'problem']).toContain(q.section);
      for (const q of buildDaily(day, 'A')) expect(['numerical', 'critical', 'data']).toContain(q.section);
    }
  });
  it('never repeats a bank item within a round and prefers unseen items', () => {
    const rng = new Rng(77);
    const qs = pickQuestions('business', [1, 2, 2, 3, 2, 1, 3, 2, 2, 1, 2, 3, 2, 2, 1], { rng });
    expect(new Set(qs.map((q) => q.id)).size).toBe(15);
    const seen = Object.fromEntries(qs.map((q) => [q.id, 5]));
    const next = pickQuestions('business', [1, 2, 2, 3, 2], { rng: new Rng(78), seen });
    for (const q of next) expect(seen[q.id]).toBeUndefined();
  });
});
