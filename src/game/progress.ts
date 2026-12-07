/** Pure game rules: XP, levels & titles, combos, stars, mastery, skill-map unlocks, streak. */
import { addDays, daysBetween, weekKey } from '../lib/date';
import type { Difficulty } from '../questions/types';

/* ---------------- XP & levels ---------------- */

export const SPEED_LIMIT_MS = 45_000;
export const COMBO_TIMEOUT_MS = 15 * 60_000;

export const XP = {
  /** per correct answer by difficulty */
  base: { 1: 10, 2: 15, 3: 20 } as Record<Difficulty, number>,
  sprintBase: { 1: 4, 2: 6, 3: 8 } as Record<Difficulty, number>,
  speed: 5,
  revenge: 10,
  perStar: 5,
  dailyBase: 30,
  dailyPerCorrect: 10,
  goal: 25,
  boss: 150,
  sim: 200,
};

/** XP needed to get from `level` to `level + 1` */
export function xpForLevel(level: number): number {
  return 100 + 40 * (level - 1);
}

export function levelInfo(xp: number): { level: number; into: number; need: number; progress: number } {
  let level = 1;
  let rest = Math.max(0, xp);
  while (rest >= xpForLevel(level)) {
    rest -= xpForLevel(level);
    level++;
  }
  const need = xpForLevel(level);
  return { level, into: rest, need, progress: rest / need };
}

export const TITLES: { from: number; title: string }[] = [
  { from: 1, title: 'Intern' },
  { from: 3, title: 'Analyst' },
  { from: 5, title: 'Associate Consultant' },
  { from: 8, title: 'Senior Associate' },
  { from: 11, title: 'Consultant' },
  { from: 15, title: 'Project Leader' },
  { from: 19, title: 'Manager' },
  { from: 24, title: 'Principal' },
  { from: 30, title: 'Partner' },
];

export function titleFor(level: number): string {
  let t = TITLES[0].title;
  for (const x of TITLES) if (level >= x.from) t = x.title;
  return t;
}

export function nextTitle(level: number): { title: string; from: number } | null {
  return TITLES.find((x) => x.from > level) ?? null;
}

/* ---------------- combos ---------------- */

export function comboMultiplier(combo: number): 1 | 2 | 3 {
  return combo >= 6 ? 3 : combo >= 3 ? 2 : 1;
}

/** combo carried over from the last round, if it ended recently */
export function carriedCombo(combo: { n: number; at: number }, now: number): number {
  return now - combo.at <= COMBO_TIMEOUT_MS ? combo.n : 0;
}

export interface XpParts {
  base: number;
  speed: number;
  combo: number;
  revenge: number;
}

export function answerXp(p: {
  correct: boolean;
  difficulty: Difficulty;
  ms: number;
  sprint: boolean;
  /** combo count including this answer (1 = first correct in a row); 0 → no multiplier */
  comboAfter: number;
  review: boolean;
}): XpParts {
  if (!p.correct) return { base: 0, speed: 0, combo: 0, revenge: 0 };
  const base = p.sprint ? XP.sprintBase[p.difficulty] : XP.base[p.difficulty];
  const speed = !p.sprint && p.ms < SPEED_LIMIT_MS ? XP.speed : 0;
  const mult = comboMultiplier(p.comboAfter);
  return { base, speed, combo: (base + speed) * (mult - 1), revenge: p.review ? XP.revenge : 0 };
}

export function sumXp(x: XpParts): number {
  return x.base + x.speed + x.combo + x.revenge;
}

/* ---------------- stars ---------------- */

/** sprint: correct answers needed for 1/2/3 stars per level (and ≥ 70 % accuracy for 2+ stars) */
export const SPRINT_TARGETS: Record<Difficulty, [number, number, number]> = {
  1: [3, 6, 9],
  2: [3, 5, 8],
  3: [2, 4, 6],
};

export function roundStars(p: { sprint: boolean; level: Difficulty; correct: number; total: number }): 0 | 1 | 2 | 3 {
  if (p.total === 0) return 0;
  const acc = p.correct / p.total;
  if (p.sprint) {
    const [a, b, c] = SPRINT_TARGETS[p.level];
    if (p.correct >= c && acc >= 0.7) return 3;
    if (p.correct >= b && acc >= 0.7) return 2;
    return p.correct >= a ? 1 : 0;
  }
  if (acc >= 0.999) return 3;
  if (acc >= 0.8) return 2;
  if (acc >= 0.4) return 1;
  return 0;
}

/** boss / exam rounds */
export const BOSS_WIN = 0.7;
export function examStars(acc: number): 0 | 1 | 2 | 3 {
  return acc >= 0.9 ? 3 : acc >= 0.8 ? 2 : acc >= BOSS_WIN ? 1 : 0;
}

/* ---------------- mastery & skill map ---------------- */

export interface Attempt {
  c: 0 | 1;
  d: Difficulty;
}

export const MASTERY_WINDOW = 25;
export const BOSS_UNLOCK = 0.6;
export const MASTERY_WEIGHT: Record<Difficulty, number> = { 1: 0.7, 2: 0.9, 3: 1 };

/** 0…1 – weighted hit rate over the last 25 answers (missing answers count as 0) */
export function mastery(recent: Attempt[]): number {
  const w = recent.slice(-MASTERY_WINDOW);
  const s = w.reduce((acc, a) => acc + (a.c ? MASTERY_WEIGHT[a.d] : 0), 0);
  return Math.min(1, s / MASTERY_WINDOW);
}

/** a level node unlocks with ≥ 2 stars on the previous level */
export function levelUnlocked(stars: number[], level: Difficulty): boolean {
  return level === 1 || stars[level - 2] >= 2;
}

/** practise at the frontier: the highest unlocked level */
export function recommendedLevel(stars: number[]): Difficulty {
  let best: Difficulty = 1;
  for (const lv of [1, 2, 3] as Difficulty[]) if (levelUnlocked(stars, lv)) best = lv;
  return best;
}

/* ---------------- daily streak ---------------- */

export interface StreakState {
  count: number;
  best: number;
  /** last day the daily goal counted for the streak (incl. days bridged by a freeze) */
  lastGoal: string | null;
  /** days that were bridged with a streak freeze */
  freezes: string[];
}

export const EMPTY_STREAK: StreakState = { count: 0, best: 0, lastGoal: null, freezes: [] };

export function freezeAvailable(s: StreakState, today: string): boolean {
  const wk = weekKey(today);
  return !s.freezes.some((f) => weekKey(f) === wk);
}

/**
 * Called on app start / before progress updates: bridges missed days with the weekly freeze
 * (one per calendar week) or resets the streak.
 */
export function reconcileStreak(s: StreakState, today: string): StreakState {
  if (!s.lastGoal || s.count === 0) return s;
  const missed = daysBetween(s.lastGoal, today) - 1;
  if (missed <= 0) return s;
  const freezes = [...s.freezes];
  for (let i = 1; i <= missed; i++) {
    const day = addDays(s.lastGoal, i);
    const wk = weekKey(day);
    if (freezes.some((f) => weekKey(f) === wk)) return { ...s, count: 0, freezes: freezes.slice(-8) };
    freezes.push(day);
  }
  return { ...s, lastGoal: addDays(s.lastGoal, missed), freezes: freezes.slice(-8) };
}

/** daily goal reached today → extend (or start) the streak */
export function registerGoal(s0: StreakState, today: string): { streak: StreakState; extended: boolean } {
  const s = reconcileStreak(s0, today);
  if (s.lastGoal === today) return { streak: s, extended: false };
  const count = s.lastGoal && s.count > 0 && daysBetween(s.lastGoal, today) === 1 ? s.count + 1 : 1;
  return { streak: { ...s, count, best: Math.max(s.best, count), lastGoal: today }, extended: true };
}

/** streak value to display today (0 if it is already broken) */
export function displayStreak(s: StreakState, today: string): number {
  return reconcileStreak(s, today).count;
}

/* ---------------- spaced repetition ("Fehler-Rache") ---------------- */

/** box 1: comes back after 10 minutes (same question); box 2: after 2 days (new numbers) */
export const REVIEW_DELAY: Record<1 | 2, number> = { 1: 10 * 60_000, 2: 2 * 86_400_000 };
export const REVIEW_MAX = 80;
