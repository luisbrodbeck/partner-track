/** Read-only helpers on the progress (what to play next, counts for the home screen). */
import { refExists } from '../questions';
import { sectionsForVersion } from '../questions/sections';
import type { SectionId } from '../questions/types';
import type { GameData, RunConfig } from './model';
import { BOSS_UNLOCK, mastery, recommendedLevel } from './progress';

export function sectionMastery(d: GameData, s: SectionId): number {
  return mastery(d.sections[s].recent);
}

/** lowest mastery among the sections of the chosen test version; ties → least recently played */
export function weakestSection(d: GameData): SectionId {
  const list = sectionsForVersion(d.settings.version);
  return list
    .map((s) => ({ s, m: sectionMastery(d, s), last: d.sections[s].last }))
    .sort((a, b) => a.m - b.m || a.last - b.last)[0].s;
}

export function practiceConfig(d: GameData, section: SectionId = weakestSection(d)): RunConfig {
  if (section === 'sprint') return { mode: 'sprint', level: recommendedLevel(d.sections.sprint.stars) };
  return { mode: 'practice', section, level: recommendedLevel(d.sections[section].stars) };
}

export function bossUnlocked(d: GameData, s: SectionId): boolean {
  return sectionMastery(d, s) >= BOSS_UNLOCK || d.sections[s].bossWins > 0;
}

export function dueCount(d: GameData, now: number): number {
  return d.review.filter((r) => r.due <= now && refExists(r.ref)).length;
}

export function nextDue(d: GameData): number | null {
  const valid = d.review.filter((r) => refExists(r.ref));
  return valid.length ? Math.min(...valid.map((r) => r.due)) : null;
}
