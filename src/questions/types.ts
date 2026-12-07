import type { ErrorTag } from './tags';

export type SectionId = 'sprint' | 'numerical' | 'critical' | 'data' | 'business' | 'leadership' | 'problem';
export type Difficulty = 1 | 2 | 3;

export type Visual =
  | {
      kind: 'table';
      title?: string;
      columns: string[];
      rows: (string | number)[][];
      note?: string;
    }
  | {
      kind: 'bars';
      title?: string;
      unit?: string;
      categories: string[];
      series: { name: string; values: number[] }[];
      decimals?: number;
      note?: string;
    }
  | { kind: 'list'; title?: string; items: string[] };

export interface Option {
  text: string;
  /** error category if this (wrong) option is chosen */
  tag?: ErrorTag;
}

export type QuestionRef =
  | { src: 'gen'; gen: string; seed: number; difficulty: Difficulty }
  | { src: 'bank'; id: string };

interface QuestionBase {
  /** unique per instance */
  id: string;
  ref: QuestionRef;
  section: SectionId;
  difficulty: Difficulty;
  /** concept key (e.g. "growth", "pp", "syllogism") – used for stats & badges */
  kind: string;
  /** English scenario / passage shown above the prompt */
  context?: string;
  visual?: Visual;
  /** English question text */
  prompt: string;
  /** German explanation, 1–2 sentences */
  explanation: string;
  /** German tip about the trap */
  trap: string;
  /** fallback error tag for wrong answers without own tag */
  defaultTag?: ErrorTag;
  /** raw numbers used by the generator (lets unit tests re-check the maths) */
  meta?: Record<string, number | string | number[] | string[] | boolean>;
}

export interface SingleQuestion extends QuestionBase {
  type: 'single';
  options: Option[];
  answer: number;
}

export interface MultiQuestion extends QuestionBase {
  type: 'multi';
  options: Option[];
  /** indices of all correct statements */
  answers: number[];
}

export interface NumericQuestion extends QuestionBase {
  type: 'numeric';
  answer: number;
  tolerance: number;
  unit?: string;
  /** typical wrong results → error tag */
  wrongGuesses?: { value: number; tag: ErrorTag }[];
}

export type Question = SingleQuestion | MultiQuestion | NumericQuestion;

export interface Generator {
  id: string;
  section: SectionId;
  kind: string;
  /** relative frequency when picking a generator */
  weight?: number;
  difficulties: Difficulty[];
  /** answer types this generator produces (numeric answers need the keypad) */
  generate(seed: number, difficulty: Difficulty): Question;
}

/* ---------- curated bank items ---------- */

export type HBStyle = 'tell' | 'sell' | 'participate' | 'delegate';

/** categorical syllogism statement over terms */
export interface Stmt {
  q: 'all' | 'some' | 'no' | 'somenot';
  a: string;
  b: string;
}

interface BankBase {
  id: string;
  difficulty: Difficulty;
  kind: string;
  context?: string;
  visual?: Visual;
  prompt: string;
  explanation: string;
  trap: string;
  defaultTag?: ErrorTag;
}

export interface BankChoice extends BankBase {
  type?: 'single';
  options: Option[];
  answer: number;
  /** keep option order (e.g. Yes/No, True/False/Cannot say) */
  fixedOrder?: boolean;
  /** Hersey-Blanchard metadata: readiness of the person + style of each option */
  hb?: { readiness: 1 | 2 | 3 | 4; styles: HBStyle[] };
  /** syllogism metadata, verified by unit tests */
  logic?: { premises: Stmt[]; conclusions?: Stmt[]; conclusion?: Stmt };
}

export interface BankNumeric extends BankBase {
  type: 'numeric';
  answer: number;
  tolerance?: number;
  unit?: string;
  wrongGuesses?: { value: number; tag: ErrorTag }[];
}

export type BankItem = BankChoice | BankNumeric;
