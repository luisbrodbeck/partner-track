/** Achievements ("Abzeichen"). */
import { SECTION_ORDER, sectionsForVersion } from '../questions/sections';
import type { GameData } from './model';

export interface BadgeDef {
  id: string;
  name: string;
  desc: string;
  icon: string;
  /** current / goal – shown as progress on locked badges */
  progress: (d: GameData) => [number, number];
}

const totalStars = (d: GameData) => SECTION_ORDER.reduce((s, id) => s + d.sections[id].stars.reduce((a, b) => a + b, 0), 0);
const totalCorrect = (d: GameData) => SECTION_ORDER.reduce((s, id) => s + d.sections[id].c, 0);
const bossTargets = (d: GameData) => sectionsForVersion(d.settings.version);

export const BADGES: BadgeDef[] = [
  { id: 'first-round', name: 'Erster Schritt', desc: 'Deine erste Runde gespielt', icon: '🎯', progress: (d) => [d.counters.rounds, 1] },
  { id: 'perfect', name: 'Makellos', desc: 'Eine Runde mit 5 von 5 richtig', icon: '💎', progress: (d) => [d.counters.perfect, 1] },
  { id: 'fast-40', name: 'Unter 40 Sekunden', desc: '5 von 5 richtig mit Ø unter 40 Sek. pro Frage', icon: '⏱️', progress: (d) => [d.counters.fastPerfect, 1] },
  { id: 'combo-10', name: '10er-Combo', desc: '10 richtige Antworten in Folge', icon: '🔥', progress: (d) => [d.bestCombo, 10] },
  { id: 'pp-pro', name: 'Prozentpunkt-Profi', desc: '10 Prozentpunkt-Fragen richtig gelöst', icon: '📐', progress: (d) => [d.counters.kinds['pp'] ?? 0, 10] },
  { id: 'sprint-10', name: 'Kopfrechen-Ass', desc: '10 richtige in einem 60-Sekunden-Sprint', icon: '⚡', progress: (d) => [d.counters.sprintBest, 10] },
  { id: 'logic-15', name: 'Logik-Maschine', desc: '15 Syllogismen richtig gelöst', icon: '🧠', progress: (d) => [d.counters.kinds['syllogism'] ?? 0, 15] },
  { id: 'hb-15', name: 'Situativ führen', desc: '15 Leadership-Situationen richtig gelöst', icon: '🤝', progress: (d) => [d.sections.leadership.c, 15] },
  { id: 'streak-3', name: 'Dranbleiber', desc: '3 Tage in Folge das Tagesziel erreicht', icon: '🕯️', progress: (d) => [d.streak.best, 3] },
  { id: 'streak-7', name: '7-Tage-Streak', desc: '7 Tage in Folge das Tagesziel erreicht', icon: '🔥', progress: (d) => [d.streak.best, 7] },
  { id: 'streak-14', name: 'Unaufhaltsam', desc: '14 Tage in Folge das Tagesziel erreicht', icon: '🏔️', progress: (d) => [d.streak.best, 14] },
  { id: 'daily-1', name: 'Tagesform', desc: 'Die erste Tages-Challenge abgeschlossen', icon: '📅', progress: (d) => [d.counters.dailies, 1] },
  { id: 'daily-7', name: 'Challenge-Serie', desc: '7 Tages-Challenges abgeschlossen', icon: '🗓️', progress: (d) => [d.counters.dailies, 7] },
  { id: 'revenge-10', name: 'Rache ist süß', desc: '10 Revanche-Fragen richtig beantwortet', icon: '⚔️', progress: (d) => [d.counters.revenge, 10] },
  { id: 'boss-1', name: 'Boss besiegt', desc: 'Einen Boss unter echten Testbedingungen besiegt', icon: '👑', progress: (d) => [d.counters.bossWins, 1] },
  {
    id: 'boss-all',
    name: 'Endgegner-Jäger',
    desc: 'Den Boss jeder Sektion deiner Testversion besiegt',
    icon: '🏆',
    progress: (d) => [bossTargets(d).filter((s) => d.sections[s].bossWins > 0).length, bossTargets(d).length],
  },
  { id: 'sim-1', name: 'Erste volle Simulation', desc: 'Eine komplette Testsimulation durchgezogen', icon: '🎓', progress: (d) => [d.counters.sims, 1] },
  {
    id: 'sim-75',
    name: 'Testreif',
    desc: 'Eine Simulation mit mindestens 75 % richtig',
    icon: '🚀',
    progress: (d) => [Math.round(Math.max(0, ...d.sims.map((s) => (s.n ? (s.c / s.n) * 100 : 0)))), 75],
  },
  {
    id: 'allrounder',
    name: 'Allrounder',
    desc: 'In jeder Sektion mindestens 5 Fragen beantwortet',
    icon: '🧭',
    progress: (d) => [SECTION_ORDER.filter((s) => d.sections[s].n >= 5).length, SECTION_ORDER.length],
  },
  { id: 'stars-30', name: 'Sternesammler', desc: '30 Sterne auf der Skill-Map gesammelt', icon: '⭐', progress: (d) => [totalStars(d), 30] },
  { id: 'correct-100', name: 'Hundert', desc: '100 Fragen richtig beantwortet', icon: '💯', progress: (d) => [totalCorrect(d), 100] },
];

export const BADGE_BY_ID = new Map(BADGES.map((b) => [b.id, b]));

export function badgeEarned(b: BadgeDef, d: GameData): boolean {
  const [cur, goal] = b.progress(d);
  return cur >= goal;
}

/** ids of badges that are earned now but were not recorded before */
export function newlyEarned(d: GameData): string[] {
  return BADGES.filter((b) => !d.badges[b.id] && badgeEarned(b, d)).map((b) => b.id);
}

export function totalStarsOf(d: GameData): number {
  return totalStars(d);
}
