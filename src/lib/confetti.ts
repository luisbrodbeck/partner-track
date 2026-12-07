import confetti from 'canvas-confetti';

const COLORS = ['#a78bfa', '#f97316', '#fbbf24', '#34d399', '#38bdf8', '#f472b6'];

export function burst(): void {
  void confetti({ particleCount: 90, spread: 75, startVelocity: 38, origin: { y: 0.65 }, colors: COLORS, disableForReducedMotion: true });
}

export function celebrate(): void {
  const end = Date.now() + 900;
  const frame = () => {
    void confetti({ particleCount: 5, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors: COLORS, disableForReducedMotion: true });
    void confetti({ particleCount: 5, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors: COLORS, disableForReducedMotion: true });
    if (Date.now() < end) requestAnimationFrame(frame);
  };
  frame();
  burst();
}
