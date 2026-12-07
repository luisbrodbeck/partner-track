/** Haptics + subtle synthesized sounds (no audio files needed, works offline). */

const prefs = { sound: true, haptics: true };
export function setFeedbackPrefs(p: { sound: boolean; haptics: boolean }): void {
  prefs.sound = p.sound;
  prefs.haptics = p.haptics;
}

/* ---------------- sound ---------------- */

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** call from the first user gesture (iOS only allows audio after a tap) */
export function unlockAudio(): void {
  if (prefs.sound) audio();
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.07): void {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + start;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

const SOUNDS = {
  tap: () => tone(1100, 0, 0.04, 'sine', 0.025),
  correct: () => {
    tone(659, 0, 0.12);
    tone(988, 0.07, 0.2);
  },
  wrong: () => {
    tone(196, 0, 0.16, 'triangle', 0.06);
    tone(165, 0.09, 0.24, 'triangle', 0.05);
  },
  combo: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.055, 0.16, 'sine', 0.05)),
  star: () => tone(1175, 0, 0.18, 'sine', 0.05),
  coin: () => {
    tone(1319, 0, 0.06, 'square', 0.02);
    tone(1760, 0.05, 0.1, 'square', 0.02);
  },
  levelUp: () => {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.08, 0.25, 'triangle', 0.06));
    [523, 659, 784].forEach((f) => tone(f, 0.45, 0.6, 'sine', 0.04));
  },
  badge: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.07, 0.22, 'sine', 0.05)),
  tick: () => tone(1600, 0, 0.035, 'square', 0.012),
  boss: () => [196, 233, 294].forEach((f, i) => tone(f, i * 0.12, 0.35, 'sawtooth', 0.025)),
};

export type SoundName = keyof typeof SOUNDS;

export function play(name: SoundName): void {
  if (!prefs.sound) return;
  try {
    SOUNDS[name]();
  } catch {
    /* audio is best effort */
  }
}

/* ---------------- haptics ---------------- */

let iosSwitch: HTMLLabelElement | null = null;

/** iOS Safari has no navigator.vibrate – toggling a native switch input (iOS 18+) triggers the system haptic */
function iosTick(): void {
  if (typeof document === 'undefined') return;
  if (!iosSwitch) {
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText = 'position:fixed;left:-200px;top:0;width:1px;height:1px;opacity:0;overflow:hidden;';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
    iosSwitch = label;
  }
  iosSwitch.click();
}

export type HapticKind = 'light' | 'success' | 'error' | 'heavy';

export function haptic(kind: HapticKind = 'light'): void {
  if (!prefs.haptics || typeof navigator === 'undefined') return;
  try {
    if (typeof navigator.vibrate === 'function') {
      const pattern: Record<HapticKind, number | number[]> = { light: 10, success: [14, 40, 14], error: [35, 60, 35], heavy: 45 };
      navigator.vibrate(pattern[kind]);
      return;
    }
    iosTick();
    if (kind === 'error' || kind === 'heavy') setTimeout(iosTick, 110);
  } catch {
    /* ignore */
  }
}
