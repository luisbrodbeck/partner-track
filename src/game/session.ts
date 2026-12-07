/** Keeps an unfinished boss / simulation run in localStorage so it survives the app being closed. */
import type { Run, RunProgress } from './model';
import { timeUp } from './run';

const KEY = 'partner-track-active-run';
const MAX_AGE = 3 * 3_600_000;

export function saveActiveRun(run: Run, prog: RunProgress): void {
  if (run.config.mode !== 'boss' && run.config.mode !== 'sim') return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ run, prog, savedAt: Date.now() }));
  } catch {
    /* storage full / private mode – resuming is optional */
  }
}

export function clearActiveRun(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function loadActiveRun(now = Date.now()): { run: Run; prog: RunProgress } | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const { run, prog, savedAt } = JSON.parse(raw) as { run: Run; prog: RunProgress; savedAt: number };
    if (!run || !prog || now - savedAt > MAX_AGE || prog.phase === 'done') {
      clearActiveRun();
      return null;
    }
    return { run, prog: resumeProgress(run, prog, now) };
  } catch {
    clearActiveRun();
    return null;
  }
}

/** like the real test, the clock keeps running while the app is closed */
export function resumeProgress(run: Run, prog: RunProgress, now: number): RunProgress {
  let p = { ...prog, qStart: now };
  if (p.phase === 'feedback') p = { ...p, phase: 'question' };
  if (p.deadline !== null && p.deadline <= now) p = timeUp(run, p, now);
  return p;
}
