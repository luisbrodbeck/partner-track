/** Pure run logic: checking answers, advancing through questions/parts, timers, summary. */
import type { ErrorTag } from '../questions/tags';
import type { Question, SectionId } from '../questions/types';
import type { AnswerRec, Response, Run, RunItem, RunProgress, TagCount } from './model';
import { BOSS_WIN, answerXp, examStars, roundStars, sumXp, type XpParts } from './progress';

export function isExam(run: Run): boolean {
  return run.config.mode === 'boss' || run.config.mode === 'sim';
}

export function checkAnswer(q: Question, r: Response | null): { correct: boolean; tag: ErrorTag | null } {
  if (!r) return { correct: false, tag: 'timeout' };
  if (q.type === 'single') {
    if (r.kind !== 'single') return { correct: false, tag: q.defaultTag ?? null };
    if (r.index === q.answer) return { correct: true, tag: null };
    return { correct: false, tag: q.options[r.index]?.tag ?? q.defaultTag ?? null };
  }
  if (q.type === 'multi') {
    if (r.kind !== 'multi') return { correct: false, tag: null };
    const sel = new Set(r.indices);
    const ok = sel.size === q.answers.length && q.answers.every((i) => sel.has(i));
    if (ok) return { correct: true, tag: null };
    const wrongPick = r.indices.find((i) => !q.answers.includes(i));
    return { correct: false, tag: wrongPick !== undefined ? 'unsupported-claim' : 'missed-statement' };
  }
  if (r.kind !== 'numeric' || !Number.isFinite(r.value)) return { correct: false, tag: q.defaultTag ?? 'calc-slip' };
  if (Math.abs(r.value - q.answer) <= q.tolerance + 1e-9) return { correct: true, tag: null };
  const guess = q.wrongGuesses?.find((g) => Math.abs(g.value - r.value) <= Math.max(q.tolerance, 1e-9) + 1e-9);
  return { correct: false, tag: guess?.tag ?? q.defaultTag ?? 'calc-slip' };
}

export function currentItem(run: Run, p: RunProgress): RunItem | null {
  return run.parts[p.part]?.items[p.index] ?? null;
}

export function startProgress(run: Run, now: number): RunProgress {
  const base: RunProgress = {
    part: 0,
    index: 0,
    answers: [],
    combo: run.startCombo,
    /** highest combo reached during this run (carried combos only count once they grow) */
    maxCombo: 0,
    phase: 'question',
    qStart: now,
    deadline: null,
  };
  if (isExam(run)) return { ...base, phase: 'part-intro' };
  if (run.sprintMs) return { ...base, deadline: now + run.sprintMs };
  return base;
}

/** start the timer of the current part (after its intro screen) */
export function beginPart(run: Run, p: RunProgress, now: number): RunProgress {
  const limit = run.parts[p.part].limitMs;
  return { ...p, phase: 'question', qStart: now, deadline: limit ? now + limit : null };
}

export function submitAnswer(run: Run, p: RunProgress, response: Response, now: number): RunProgress {
  const item = currentItem(run, p);
  if (!item || p.phase !== 'question') return p;
  const q = item.q;
  const { correct, tag } = checkAnswer(q, response);
  const ms = Math.max(0, now - p.qStart);
  const exam = isExam(run);
  const comboAfter = exam ? p.combo : correct ? p.combo + 1 : 0;
  const xp = answerXp({
    correct,
    difficulty: q.difficulty,
    ms,
    sprint: run.config.mode === 'sprint',
    comboAfter: exam ? 0 : comboAfter,
    review: !!item.reviewKey,
  });
  const rec: AnswerRec = { part: p.part, index: p.index, response, correct, ms, tag, xp, comboAfter };
  const next: RunProgress = {
    ...p,
    answers: [...p.answers, rec],
    combo: comboAfter,
    maxCombo: Math.max(p.maxCombo, comboAfter),
  };
  if (run.feedback) return { ...next, phase: 'feedback' };
  return advance(run, next, now);
}

/** move on to the next question / part */
export function advance(run: Run, p: RunProgress, now: number): RunProgress {
  const part = run.parts[p.part];
  if (p.index + 1 < part.items.length) return { ...p, index: p.index + 1, phase: 'question', qStart: now };
  if (p.part + 1 < run.parts.length) return { ...p, part: p.part + 1, index: 0, phase: 'part-intro', deadline: null };
  return { ...p, phase: 'done', deadline: null };
}

/** the part / sprint timer ran out */
export function timeUp(run: Run, p: RunProgress, now: number): RunProgress {
  if (p.phase === 'done') return p;
  if (!isExam(run)) return { ...p, phase: 'done', deadline: null };
  // exam: every question of this part not answered yet scores 0 (like the real test)
  const part = run.parts[p.part];
  const answered = new Set(p.answers.filter((a) => a.part === p.part).map((a) => a.index));
  const missing: AnswerRec[] = [];
  for (let i = 0; i < part.items.length; i++) {
    if (answered.has(i)) continue;
    missing.push({
      part: p.part,
      index: i,
      response: null,
      correct: false,
      ms: 0,
      tag: 'timeout',
      xp: { base: 0, speed: 0, combo: 0, revenge: 0 },
      comboAfter: p.combo,
    });
  }
  const q: RunProgress = { ...p, answers: [...p.answers, ...missing], index: part.items.length - 1 };
  return advance(run, q, now);
}

/* ---------------- summary ---------------- */

export interface SectionTally {
  n: number;
  c: number;
  answered: number;
  ms: number;
  tags: TagCount;
}

export interface RunSummary {
  total: number;
  correct: number;
  accuracy: number;
  answered: number;
  avgMs: number;
  stars: 0 | 1 | 2 | 3;
  bySection: Partial<Record<SectionId, SectionTally>>;
  xp: XpParts;
  maxCombo: number;
  endCombo: number;
  bossWon: boolean;
  fastPerfect: boolean;
  perfect: boolean;
}

export function summarize(run: Run, p: RunProgress): RunSummary {
  const answers = p.answers;
  const total = answers.length;
  const correct = answers.filter((a) => a.correct).length;
  const answered = answers.filter((a) => a.response !== null);
  const avgMs = answered.length ? answered.reduce((s, a) => s + a.ms, 0) / answered.length : 0;
  const accuracy = total ? correct / total : 0;
  const mode = run.config.mode;
  const bySection: Partial<Record<SectionId, SectionTally>> = {};
  const xp: XpParts = { base: 0, speed: 0, combo: 0, revenge: 0 };
  for (const a of answers) {
    const q = run.parts[a.part].items[a.index].q;
    const t = (bySection[q.section] ??= { n: 0, c: 0, answered: 0, ms: 0, tags: {} });
    t.n++;
    if (a.correct) t.c++;
    if (a.response) {
      t.answered++;
      t.ms += a.ms;
    }
    if (!a.correct && a.tag) t.tags[a.tag] = (t.tags[a.tag] ?? 0) + 1;
    xp.base += a.xp.base;
    xp.speed += a.xp.speed;
    xp.combo += a.xp.combo;
    xp.revenge += a.xp.revenge;
  }
  const exam = isExam(run);
  const stars = exam
    ? examStars(accuracy)
    : roundStars({ sprint: mode === 'sprint', level: run.config.level ?? 1, correct, total });
  const short = mode === 'practice' || mode === 'daily' || mode === 'review';
  const perfect = short && total >= 5 && correct === total;
  return {
    total,
    correct,
    accuracy,
    answered: answered.length,
    avgMs,
    stars,
    bySection,
    xp,
    maxCombo: p.maxCombo,
    endCombo: p.combo,
    bossWon: mode === 'boss' && accuracy >= BOSS_WIN,
    fastPerfect: perfect && avgMs < 40_000,
    perfect,
  };
}

export function answerXpTotal(a: AnswerRec): number {
  return sumXp(a.xp);
}

/** top error tags of a tally, most frequent first */
export function topTags(tags: TagCount, n = 3): { tag: ErrorTag; count: number }[] {
  return (Object.entries(tags) as [ErrorTag, number][])
    .filter(([, c]) => c > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([tag, count]) => ({ tag, count }));
}
