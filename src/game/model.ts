/** Shared data types of the game (persisted progress + runs). */
import type { ErrorTag } from '../questions/tags';
import type { TestVersion } from '../questions/sections';
import { SECTION_ORDER } from '../questions/sections';
import type { Difficulty, Question, QuestionRef, SectionId } from '../questions/types';
import type { Attempt, StreakState, XpParts } from './progress';
import { EMPTY_STREAK } from './progress';

/* ---------------- runs ---------------- */

export type Mode = 'practice' | 'sprint' | 'daily' | 'review' | 'boss' | 'sim';

export interface RunConfig {
  mode: Mode;
  section?: SectionId;
  level?: Difficulty;
  version?: TestVersion;
}

export interface RunItem {
  q: Question;
  /** key of the "Fehler-Rache" entry this question belongs to */
  reviewKey?: string;
}

export interface RunPart {
  section: SectionId;
  items: RunItem[];
  /** section time limit in ms (boss / simulation) */
  limitMs: number | null;
}

export interface Run {
  id: string;
  config: RunConfig;
  title: string;
  subtitle: string;
  parts: RunPart[];
  /** immediate feedback + explanation after every answer */
  feedback: boolean;
  /** overall time limit (sprint) */
  sprintMs: number | null;
  startCombo: number;
  createdAt: number;
}

export type Response =
  | { kind: 'single'; index: number }
  | { kind: 'multi'; indices: number[] }
  | { kind: 'numeric'; value: number; raw: string };

export interface AnswerRec {
  part: number;
  index: number;
  /** null = not answered in time */
  response: Response | null;
  correct: boolean;
  ms: number;
  tag: ErrorTag | null;
  xp: XpParts;
  comboAfter: number;
}

export type Phase = 'part-intro' | 'question' | 'feedback' | 'done';

export interface RunProgress {
  part: number;
  index: number;
  answers: AnswerRec[];
  combo: number;
  maxCombo: number;
  phase: Phase;
  qStart: number;
  /** end of the current part (boss / simulation) or of the sprint */
  deadline: number | null;
}

/* ---------------- persisted progress ---------------- */

export interface Settings {
  testDate: string | null;
  version: 'A' | 'B' | 'AB';
  dailyGoal: number;
  sound: boolean;
  haptics: boolean;
  onboarded: boolean;
}

export type TagCount = Partial<Record<ErrorTag, number>>;

export interface SectionProg {
  /** rolling window for mastery */
  recent: Attempt[];
  /** lifetime: questions, correct, answered-with-time, total ms */
  n: number;
  c: number;
  timed: number;
  ms: number;
  /** best stars per level node (Basics / Profi / Experte) */
  stars: [number, number, number];
  rounds: number;
  bossWins: number;
  /** best boss accuracy 0…1, −1 = never tried */
  bossBest: number;
  last: number;
  tags: TagCount;
}

export interface DayStat {
  rounds: number;
  xp: number;
  n: number;
  c: number;
  ms: number;
}

export interface ReviewItem {
  key: string;
  ref: QuestionRef;
  section: SectionId;
  box: 1 | 2;
  due: number;
  added: number;
}

export interface SimPartRecord {
  section: SectionId;
  n: number;
  c: number;
  answered: number;
  ms: number;
  tags: TagCount;
}

export interface SimRecord {
  at: number;
  version: TestVersion;
  n: number;
  c: number;
  parts: SimPartRecord[];
}

export interface Counters {
  rounds: number;
  perfect: number;
  fastPerfect: number;
  revenge: number;
  avenged: number;
  dailies: number;
  sims: number;
  bossWins: number;
  sprintBest: number;
  /** correct answers per question kind */
  kinds: Record<string, number>;
}

export interface GameData {
  v: 1;
  xp: number;
  combo: { n: number; at: number };
  bestCombo: number;
  sections: Record<SectionId, SectionProg>;
  days: Record<string, DayStat>;
  streak: StreakState;
  badges: Record<string, number>;
  counters: Counters;
  review: ReviewItem[];
  seen: Record<string, number>;
  daily: { date: string; correct: number; total: number } | null;
  sims: SimRecord[];
  settings: Settings;
}

export function emptySection(): SectionProg {
  return { recent: [], n: 0, c: 0, timed: 0, ms: 0, stars: [0, 0, 0], rounds: 0, bossWins: 0, bossBest: -1, last: 0, tags: {} };
}

export function initialData(): GameData {
  return {
    v: 1,
    xp: 0,
    combo: { n: 0, at: 0 },
    bestCombo: 0,
    sections: Object.fromEntries(SECTION_ORDER.map((s) => [s, emptySection()])) as Record<SectionId, SectionProg>,
    days: {},
    streak: { ...EMPTY_STREAK },
    badges: {},
    counters: { rounds: 0, perfect: 0, fastPerfect: 0, revenge: 0, avenged: 0, dailies: 0, sims: 0, bossWins: 0, sprintBest: 0, kinds: {} },
    review: [],
    seen: {},
    daily: null,
    sims: [],
    settings: { testDate: null, version: 'AB', dailyGoal: 3, sound: true, haptics: true, onboarded: false },
  };
}
