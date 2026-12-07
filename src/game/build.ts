/** Builds runs (rounds, sprint, daily, revenge, boss, simulation) from the current progress. */
import { Rng, randomSeed } from '../lib/rng';
import { buildDaily, buildQuestion, examLevels, pickQuestions, refExists, variantRef } from '../questions';
import { LEVEL_NAMES, SECTIONS, SIMULATIONS } from '../questions/sections';
import type { Difficulty, SectionId } from '../questions/types';
import type { ReviewItem, Run, RunConfig, RunItem, RunPart } from './model';

export const ROUND_SIZE = 5;
export const SPRINT_MS = 60_000;

export interface BuildCtx {
  now: number;
  today: string;
  seen: Record<string, number>;
  review: ReviewItem[];
  combo: number;
  version: 'A' | 'B' | 'AB';
}

export function dueReviews(review: ReviewItem[], now: number, section?: SectionId): ReviewItem[] {
  return review
    .filter((r) => r.due <= now && (!section || r.section === section) && refExists(r.ref))
    .sort((a, b) => a.due - b.due);
}

function reviewItem(r: ReviewItem, rng: Rng): RunItem {
  const ref = r.box === 2 ? variantRef(r.ref, rng.seed()) : r.ref;
  return { q: buildQuestion(ref, rng.seed()), reviewKey: r.key };
}

function makeRun(cfg: RunConfig, ctx: BuildCtx, title: string, subtitle: string, parts: RunPart[], extra: Partial<Run> = {}): Run {
  return {
    id: `${cfg.mode}-${ctx.now}-${Math.floor(Math.random() * 1e6)}`,
    config: cfg,
    title,
    subtitle,
    parts,
    feedback: true,
    sprintMs: null,
    startCombo: ctx.combo,
    createdAt: ctx.now,
    ...extra,
  };
}

export function buildRun(cfg: RunConfig, ctx: BuildCtx, rng: Rng = new Rng(randomSeed())): Run {
  switch (cfg.mode) {
    case 'practice': {
      const section = cfg.section ?? 'numerical';
      const level: Difficulty = cfg.level ?? 1;
      const items: RunItem[] = pickQuestions(section, Array<Difficulty>(ROUND_SIZE).fill(level), { rng, seen: ctx.seen }).map((q) => ({ q }));
      // one due "Fehler-Rache" question of this section sneaks into the round
      const due = dueReviews(ctx.review, ctx.now, section).find((r) => !items.some((it) => it.q.id === r.key));
      if (due) items[rng.int(1, ROUND_SIZE - 1)] = reviewItem(due, rng);
      const s = SECTIONS[section];
      return makeRun({ ...cfg, section, level }, ctx, s.name, `${LEVEL_NAMES[level]} · ${ROUND_SIZE} Fragen`, [
        { section, items, limitMs: null },
      ]);
    }
    case 'sprint': {
      const level: Difficulty = cfg.level ?? 1;
      const items = pickQuestions('sprint', Array<Difficulty>(40).fill(level), { rng }).map((q) => ({ q }));
      return makeRun({ ...cfg, section: 'sprint', level }, ctx, 'Kopfrechen-Sprint', `${LEVEL_NAMES[level]} · 60 Sekunden`, [
        { section: 'sprint', items, limitMs: null },
      ], { sprintMs: SPRINT_MS });
    }
    case 'daily': {
      const items = buildDaily(ctx.today, ctx.version).map((q) => ({ q }));
      return makeRun(cfg, ctx, 'Tages-Challenge', '5 gemischte Fragen · Bonus-XP', [{ section: items[0].q.section, items, limitMs: null }]);
    }
    case 'review': {
      let list = dueReviews(ctx.review, ctx.now);
      if (!list.length) list = ctx.review.filter((r) => refExists(r.ref)).sort((a, b) => a.due - b.due);
      const items = list.slice(0, ROUND_SIZE).map((r) => reviewItem(r, rng));
      return makeRun(cfg, ctx, 'Revanche', `${items.length} Fehler von früher`, [
        { section: items[0]?.q.section ?? 'numerical', items, limitMs: null },
      ]);
    }
    case 'boss': {
      const section = cfg.section ?? 'numerical';
      const s = SECTIONS[section];
      const levels = examLevels(s.boss.questions, rng);
      const items = pickQuestions(section, levels, { rng, seen: ctx.seen }).map((q) => ({ q }));
      return makeRun({ ...cfg, section }, ctx, `Boss: ${s.name}`, `${s.boss.questions} Fragen · ${s.boss.minutes} Minuten`, [
        { section, items, limitMs: s.boss.minutes * 60_000 },
      ], { feedback: false, startCombo: 0 });
    }
    case 'sim': {
      const version = cfg.version ?? 'A';
      const sim = SIMULATIONS[version];
      const exclude = new Set<string>();
      const parts: RunPart[] = sim.parts.map((pt) => ({
        section: pt.section,
        items: pickQuestions(pt.section, examLevels(pt.questions, rng), { rng, seen: ctx.seen, exclude }).map((q) => ({ q })),
        limitMs: pt.minutes * 60_000,
      }));
      return makeRun({ ...cfg, version }, ctx, `Simulation ${sim.name}`, sim.blurb, parts, { feedback: false, startCombo: 0 });
    }
  }
}
