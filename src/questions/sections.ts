import type { Difficulty, SectionId } from './types';

export type TestVersion = 'A' | 'B';

export interface SectionMeta {
  id: SectionId;
  name: string;
  short: string;
  emoji: string;
  color: string;
  /** which official test version contains this section */
  versions: TestVersion[];
  /** "real test" conditions used for the boss round */
  boss: { questions: number; minutes: number };
  blurb: string;
  strategy: string;
}

export const SECTIONS: Record<SectionId, SectionMeta> = {
  sprint: {
    id: 'sprint',
    name: 'Kopfrechen-Sprint',
    short: 'Sprint',
    emoji: '⚡',
    color: '#fbbf24',
    versions: [],
    boss: { questions: 20, minutes: 3 },
    blurb: '60 Sekunden – so viele Aufgaben wie möglich',
    strategy: 'Erst überschlagen, dann rechnen. Bei Optionen mit Faktor-10-Abstand reicht die Größenordnung.',
  },
  numerical: {
    id: 'numerical',
    name: 'Numerical Reasoning',
    short: 'Numerical',
    emoji: '📊',
    color: '#38bdf8',
    versions: ['A', 'B'],
    boss: { questions: 12, minutes: 10 },
    blurb: 'Tabellen & Charts: Wachstum, Anteile, Margen, Break-even',
    strategy: 'Erst die Frage lesen, dann nur die nötigen Zahlen suchen. Einheiten in Titel und Spaltenkopf prüfen.',
  },
  critical: {
    id: 'critical',
    name: 'Critical Thinking',
    short: 'Critical',
    emoji: '🧠',
    color: '#a78bfa',
    versions: ['A'],
    boss: { questions: 16, minutes: 12 },
    blurb: 'Syllogismen, Annahmen, Argumente stärken/schwächen',
    strategy: 'Nur der Text zählt – kein Weltwissen. Bei Syllogismen ein Gegenbeispiel suchen.',
  },
  data: {
    id: 'data',
    name: 'Working with Data',
    short: 'Data',
    emoji: '📈',
    color: '#2dd4bf',
    versions: ['A'],
    boss: { questions: 12, minutes: 10 },
    blurb: 'Median vs. Mittelwert, Stichproben, Kennzahlen, Charts',
    strategy: 'Frag dich: Welche Zahl beantwortet genau die Business-Frage? Achte auf Ausreißer und Stichproben.',
  },
  business: {
    id: 'business',
    name: 'Business Judgment',
    short: 'Business',
    emoji: '💼',
    color: '#34d399',
    versions: ['B'],
    boss: { questions: 15, minutes: 10 },
    blurb: 'Zwei plausible erste Schritte – welcher trifft die Ursache?',
    strategy: 'Suche den einen entscheidenden Fakt im Fall. Die bessere Option geht an die Ursache, nicht an das Symptom.',
  },
  leadership: {
    id: 'leadership',
    name: 'Leadership & People',
    short: 'Leadership',
    emoji: '🤝',
    color: '#f472b6',
    versions: ['B'],
    boss: { questions: 12, minutes: 10 },
    blurb: 'Situatives Führen nach Hersey-Blanchard',
    strategy: 'Zwei Fragen: Kann die Person das schon? Will/traut sie es sich zu? Daraus folgt Tell, Sell, Participate oder Delegate.',
  },
  problem: {
    id: 'problem',
    name: 'Problem Solving',
    short: 'Problem',
    emoji: '🧩',
    color: '#fb923c',
    versions: ['B'],
    boss: { questions: 12, minutes: 9 },
    blurb: 'Terminplanung, Regel-Priorität, Raten & Zeiten',
    strategy: 'Mit der restriktivsten Regel starten und eliminieren. Bei Raten: erst Kapazität pro Stunde, dann Zeit.',
  },
};

export const SECTION_ORDER: SectionId[] = ['sprint', 'numerical', 'critical', 'data', 'business', 'leadership', 'problem'];
export const TEST_SECTIONS: SectionId[] = SECTION_ORDER.filter((s) => s !== 'sprint');

export const LEVEL_NAMES: Record<Difficulty, string> = { 1: 'Basics', 2: 'Profi', 3: 'Experte' };

export interface SimPart {
  section: SectionId;
  questions: number;
  minutes: number;
}

export const SIMULATIONS: Record<TestVersion, { name: string; blurb: string; parts: SimPart[] }> = {
  A: {
    name: 'Version A · Europa',
    blurb: '3 Tests · 40 Fragen · 32 Min',
    parts: [
      { section: 'numerical', questions: 12, minutes: 10 },
      { section: 'critical', questions: 16, minutes: 12 },
      { section: 'data', questions: 12, minutes: 10 },
    ],
  },
  B: {
    name: 'Version B',
    blurb: '4 Tests · 51 Fragen · 39 Min',
    parts: [
      { section: 'numerical', questions: 12, minutes: 10 },
      { section: 'business', questions: 15, minutes: 10 },
      { section: 'leadership', questions: 12, minutes: 10 },
      { section: 'problem', questions: 12, minutes: 9 },
    ],
  },
};

export function sectionsForVersion(v: 'A' | 'B' | 'AB'): SectionId[] {
  if (v === 'AB') return TEST_SECTIONS;
  return TEST_SECTIONS.filter((s) => SECTIONS[s].versions.includes(v));
}
