/** Persisted game state (localStorage) + actions. */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { dateKey } from '../lib/date';
import { SECTION_ORDER } from '../questions/sections';
import { applyRun, type Outcome } from './apply';
import { buildRun } from './build';
import { emptySection, initialData, type GameData, type Run, type RunConfig, type RunProgress, type Settings } from './model';
import { carriedCombo, reconcileStreak } from './progress';

interface Actions {
  /** build a new run from the current progress */
  makeRun(cfg: RunConfig): Run;
  /** book a finished run (XP, streak, mastery, badges …) and return what happened */
  finishRun(run: Run, prog: RunProgress): Outcome;
  updateSettings(p: Partial<Settings>): void;
  /** bridge/reset the streak after missed days (on app start & day change) */
  refresh(): void;
  resetProgress(): void;
}

export type GameStore = GameData & Actions;

const DATA_KEYS = Object.keys(initialData()) as (keyof GameData)[];

export function dataOf(s: GameData): GameData {
  return Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]])) as unknown as GameData;
}

function mergeWithDefaults(persisted: unknown): GameData {
  const p = (persisted ?? {}) as Partial<GameData>;
  const init = initialData();
  return {
    ...init,
    ...p,
    sections: Object.fromEntries(
      SECTION_ORDER.map((s) => [s, { ...emptySection(), ...(p.sections?.[s] ?? {}) }]),
    ) as GameData['sections'],
    counters: { ...init.counters, ...(p.counters ?? {}) },
    settings: { ...init.settings, ...(p.settings ?? {}) },
    streak: { ...init.streak, ...(p.streak ?? {}) },
    combo: { ...init.combo, ...(p.combo ?? {}) },
  };
}

export const useGame = create<GameStore>()(
  persist(
    (set, get) => ({
      ...initialData(),
      makeRun(cfg) {
        const s = get();
        const now = Date.now();
        return buildRun(cfg, {
          now,
          today: dateKey(new Date(now)),
          seen: s.seen,
          review: s.review,
          combo: carriedCombo(s.combo, now),
          version: s.settings.version,
        });
      },
      finishRun(run, prog) {
        const { data, outcome } = applyRun(dataOf(get()), run, prog, Date.now());
        set(data);
        return outcome;
      },
      updateSettings(p) {
        set((s) => ({ settings: { ...s.settings, ...p } }));
      },
      refresh() {
        const s = get();
        const streak = reconcileStreak(s.streak, dateKey());
        if (streak !== s.streak) set({ streak });
      },
      resetProgress() {
        set({ ...initialData(), settings: get().settings });
      },
    }),
    {
      name: 'partner-track',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => dataOf(s),
      merge: (persisted, current) => ({ ...current, ...mergeWithDefaults(persisted) }),
    },
  ),
);
