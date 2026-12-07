/** Applies a finished run to the persisted progress (pure → easy to test). */
import { addDays, dateKey, daysBetween } from '../lib/date';
import { SECTION_ORDER } from '../questions/sections';
import type { Difficulty, SectionId } from '../questions/types';
import { newlyEarned } from './badges';
import type { GameData, Run, RunProgress, SimRecord } from './model';
import { BOSS_UNLOCK, MASTERY_WINDOW, REVIEW_DELAY, REVIEW_MAX, XP, levelInfo, mastery, reconcileStreak, registerGoal, titleFor } from './progress';
import { isExam, summarize, type RunSummary } from './run';

export interface XpLine {
  label: string;
  xp: number;
}

export interface Outcome {
  summary: RunSummary;
  xpLines: XpLine[];
  xpGained: number;
  xpBefore: number;
  levelBefore: number;
  levelAfter: number;
  titleBefore: string;
  titleAfter: string;
  newBadges: string[];
  goal: number;
  roundsToday: number;
  goalReached: boolean;
  streak: number;
  streakExtended: boolean;
  /** stars of the played node before this run (practice / sprint) */
  starsBefore: number;
  unlockedLevel: Difficulty | null;
  masteryBefore: number;
  masteryAfter: number;
  /** sections whose boss got unlocked by this run (mastery crossed 60 %) */
  bossUnlocked: SectionId[];
  avenged: number;
  revengeCorrect: number;
}

const DAYS_KEPT = 120;

export function applyRun(data0: GameData, run: Run, prog: RunProgress, now: number): { data: GameData; outcome: Outcome } {
  const d: GameData = structuredClone(data0);
  const today = dateKey(new Date(now));
  const summary = summarize(run, prog);
  const mode = run.config.mode;
  const exam = isExam(run);
  const mainSection: SectionId = run.config.section ?? run.parts[0].section;
  const masteryBefore = mastery(d.sections[mainSection].recent);
  const before = Object.fromEntries(SECTION_ORDER.map((s) => [s, mastery(d.sections[s].recent)])) as Record<SectionId, number>;
  const xpBefore = d.xp;
  const levelBefore = levelInfo(xpBefore).level;

  /* ---- per answer: stats, mastery window, seen, revenge queue ---- */
  let revengeCorrect = 0;
  let avenged = 0;
  for (const a of prog.answers) {
    const item = run.parts[a.part].items[a.index];
    const q = item.q;
    const sp = d.sections[q.section];
    sp.n++;
    if (a.correct) sp.c++;
    if (a.response) {
      sp.timed++;
      sp.ms += a.ms;
    }
    sp.last = now;
    sp.recent.push({ c: a.correct ? 1 : 0, d: q.difficulty });
    if (sp.recent.length > MASTERY_WINDOW) sp.recent = sp.recent.slice(-MASTERY_WINDOW);
    if (!a.correct && a.tag) sp.tags[a.tag] = (sp.tags[a.tag] ?? 0) + 1;
    if (a.correct) d.counters.kinds[q.kind] = (d.counters.kinds[q.kind] ?? 0) + 1;
    if (q.ref.src === 'bank') d.seen[q.ref.id] = (d.seen[q.ref.id] ?? 0) + 1;

    const key = item.reviewKey ?? q.id;
    const idx = d.review.findIndex((r) => r.key === key);
    if (a.correct) {
      if (item.reviewKey) revengeCorrect++;
      if (idx >= 0) {
        const r = d.review[idx];
        if (r.box === 1) {
          r.box = 2;
          r.due = now + REVIEW_DELAY[2];
        } else {
          d.review.splice(idx, 1);
          avenged++;
        }
      }
    } else if (a.response) {
      if (idx >= 0) {
        d.review[idx].box = 1;
        d.review[idx].due = now + REVIEW_DELAY[1];
      } else {
        d.review.push({ key, ref: q.ref, section: q.section, box: 1, due: now + REVIEW_DELAY[1], added: now });
      }
    }
  }
  if (d.review.length > REVIEW_MAX) d.review = d.review.sort((a, b) => a.added - b.added).slice(-REVIEW_MAX);
  d.counters.revenge += revengeCorrect;
  d.counters.avenged += avenged;

  /* ---- XP lines ---- */
  const lines: XpLine[] = [];
  const push = (label: string, xp: number) => {
    if (xp > 0) lines.push({ label, xp });
  };
  push('Richtige Antworten', summary.xp.base);
  push('Tempo-Bonus (< 45 s)', summary.xp.speed);
  push('Combo-Bonus', summary.xp.combo);
  push('Revanche-Bonus', summary.xp.revenge);
  if (!exam) push(`${summary.stars} ${summary.stars === 1 ? 'Stern' : 'Sterne'}`, summary.stars * XP.perStar);
  if (mode === 'daily') {
    push('Tages-Challenge', XP.dailyBase + XP.dailyPerCorrect * summary.correct);
    d.daily = { date: today, correct: summary.correct, total: summary.total };
    d.counters.dailies++;
  }
  if (mode === 'boss' && summary.bossWon) push('Boss besiegt', XP.boss);
  if (mode === 'sim') push('Simulation abgeschlossen', XP.sim);

  /* ---- day stats, daily goal, streak ---- */
  const goal = d.settings.dailyGoal;
  const day = (d.days[today] ??= { rounds: 0, xp: 0, n: 0, c: 0, ms: 0 });
  const roundsBefore = day.rounds;
  day.rounds += mode === 'sim' ? Math.max(3, goal) : 1;
  const goalReached = roundsBefore < goal && day.rounds >= goal;
  let streakExtended = false;
  if (goalReached) {
    push('Tagesziel erreicht', XP.goal);
    const r = registerGoal(d.streak, today);
    d.streak = r.streak;
    streakExtended = r.extended;
  } else {
    d.streak = reconcileStreak(d.streak, today);
  }
  const xpGained = lines.reduce((s, l) => s + l.xp, 0);
  d.xp += xpGained;
  day.xp += xpGained;
  for (const a of prog.answers) {
    day.n++;
    if (a.correct) day.c++;
    day.ms += a.ms;
  }

  /* ---- section nodes, boss, simulation ---- */
  let starsBefore = 0;
  let unlockedLevel: Difficulty | null = null;
  if ((mode === 'practice' || mode === 'sprint') && run.config.level) {
    const sp = d.sections[mainSection];
    const lv = run.config.level;
    starsBefore = sp.stars[lv - 1];
    sp.stars[lv - 1] = Math.max(starsBefore, summary.stars);
    sp.rounds++;
    if (lv < 3 && starsBefore < 2 && summary.stars >= 2) unlockedLevel = (lv + 1) as Difficulty;
  }
  if (mode === 'boss') {
    const sp = d.sections[mainSection];
    sp.bossBest = Math.max(sp.bossBest, summary.accuracy);
    if (summary.bossWon) {
      sp.bossWins++;
      d.counters.bossWins++;
    }
  }
  if (mode === 'sim' && run.config.version) {
    const rec: SimRecord = {
      at: now,
      version: run.config.version,
      n: summary.total,
      c: summary.correct,
      parts: run.parts.map((p) => {
        const t = summary.bySection[p.section] ?? { n: 0, c: 0, answered: 0, ms: 0, tags: {} };
        return { section: p.section, n: t.n, c: t.c, answered: t.answered, ms: t.ms, tags: t.tags };
      }),
    };
    d.sims = [...d.sims, rec].slice(-12);
    d.counters.sims++;
  }

  /* ---- combo, counters ---- */
  if (run.feedback) {
    d.combo = { n: prog.combo, at: now };
    d.bestCombo = Math.max(d.bestCombo, prog.maxCombo);
  }
  d.counters.rounds++;
  if (summary.perfect) d.counters.perfect++;
  if (summary.fastPerfect) d.counters.fastPerfect++;
  if (mode === 'sprint') d.counters.sprintBest = Math.max(d.counters.sprintBest, summary.correct);

  /* ---- badges ---- */
  const newBadges = newlyEarned(d);
  for (const id of newBadges) d.badges[id] = now;

  /* ---- housekeeping ---- */
  for (const k of Object.keys(d.days)) if (daysBetween(k, today) > DAYS_KEPT) delete d.days[k];

  const masteryAfter = mastery(d.sections[mainSection].recent);
  const levelAfter = levelInfo(d.xp).level;
  return {
    data: d,
    outcome: {
      summary,
      xpLines: lines,
      xpGained,
      xpBefore,
      levelBefore,
      levelAfter,
      titleBefore: titleFor(levelBefore),
      titleAfter: titleFor(levelAfter),
      newBadges,
      goal,
      roundsToday: day.rounds,
      goalReached,
      streak: d.streak.count,
      streakExtended,
      starsBefore,
      unlockedLevel,
      masteryBefore,
      masteryAfter,
      bossUnlocked: SECTION_ORDER.filter((s) => before[s] < BOSS_UNLOCK && mastery(d.sections[s].recent) >= BOSS_UNLOCK),
      avenged,
      revengeCorrect,
    },
  };
}

/** today's rounds */
export function roundsOn(d: GameData, day: string): number {
  return d.days[day]?.rounds ?? 0;
}

export function yesterdayOf(day: string): string {
  return addDays(day, -1);
}
