/** Tiny navigation store (no router needed for a single-screen mobile app). */
import { create } from 'zustand';
import type { Outcome } from './apply';
import type { Run, RunConfig, RunProgress } from './model';
import { clearActiveRun } from './session';
import { useGame } from './store';

export type Tab = 'home' | 'map' | 'cheats' | 'stats' | 'profile';

export type View =
  | { name: 'tabs' }
  | { name: 'run'; run: Run; prog?: RunProgress }
  | { name: 'result'; run: Run; prog: RunProgress; outcome: Outcome };

interface Nav {
  tab: Tab;
  view: View;
  setTab(t: Tab): void;
  start(cfg: RunConfig): void;
  resume(run: Run, prog: RunProgress): void;
  finish(run: Run, prog: RunProgress): void;
  home(): void;
}

export const useNav = create<Nav>()((set) => ({
  tab: 'home',
  view: { name: 'tabs' },
  setTab: (tab) => set({ tab, view: { name: 'tabs' } }),
  start: (cfg) => {
    const run = useGame.getState().makeRun(cfg);
    set({ view: { name: 'run', run } });
  },
  resume: (run, prog) => set({ view: { name: 'run', run, prog } }),
  finish: (run, prog) => {
    clearActiveRun();
    const outcome = useGame.getState().finishRun(run, prog);
    set({ view: { name: 'result', run, prog, outcome } });
  },
  home: () => set({ view: { name: 'tabs' } }),
}));
