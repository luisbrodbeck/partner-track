/** First launch: test version, test date, daily goal. */
import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { Button, Stepper, cx } from '../components/ui';
import type { Settings } from '../game/model';
import { useGame } from '../game/store';
import { dateKey } from '../lib/date';

const VERSIONS: { v: Settings['version']; title: string; text: string }[] = [
  { v: 'A', title: 'Version A · Europa', text: 'Numerical Reasoning, Critical Thinking, Working with Data' },
  { v: 'B', title: 'Version B · 4 Tests', text: 'Numerical, Business Judgment, Leadership & People, Problem Solving' },
  { v: 'AB', title: 'Weiß ich noch nicht', text: 'Alle Sektionen trainieren' },
];

export function Onboarding() {
  const update = useGame((s) => s.updateSettings);
  const settings = useGame((s) => s.settings);
  const [step, setStep] = useState(0);
  const [version, setVersion] = useState<Settings['version']>(settings.version);
  const [date, setDate] = useState(settings.testDate ?? '');
  const [goal, setGoal] = useState(settings.dailyGoal);

  return (
    <div className="fixed inset-0 z-50 mx-auto flex max-w-[480px] flex-col bg-bg px-5 pt-safe pb-safe">
      <AnimatePresence mode="wait">
        {step === 0 ? (
          <motion.div key="s0" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -40, opacity: 0 }} className="flex flex-1 flex-col">
            <div className="flex flex-1 flex-col justify-center">
              <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" className="mb-5 h-20 w-20 rounded-3xl shadow-xl shadow-violet-900/40" />
              <h1 className="text-4xl font-black leading-tight tracking-tight">
                Willkommen bei <span className="text-grad">Partner Track</span>
              </h1>
              <p className="mt-3 text-[16px] leading-relaxed text-muted">
                Dein Trainingslager fürs Online-Assessment: Runden von 2–5 Minuten, XP, Streaks und echte Testbedingungen, wenn du bereit bist.
              </p>
              <h2 className="mt-8 mb-3 text-sm font-semibold uppercase tracking-wider text-muted">Welche Testversion erwartest du?</h2>
              <div className="space-y-2">
                {VERSIONS.map((o) => (
                  <button
                    key={o.v}
                    type="button"
                    onClick={() => setVersion(o.v)}
                    className={cx('w-full rounded-2xl border p-4 text-left transition-colors', version === o.v ? 'border-brand bg-brand/15' : 'border-line bg-surface')}
                  >
                    <div className="font-bold">{o.title}</div>
                    <div className="text-[13px] text-muted">{o.text}</div>
                  </button>
                ))}
              </div>
            </div>
            <Button size="xl" full className="mt-6" onClick={() => setStep(1)}>
              Weiter
            </Button>
          </motion.div>
        ) : (
          <motion.div key="s1" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -40, opacity: 0 }} className="flex flex-1 flex-col">
            <div className="flex flex-1 flex-col justify-center">
              <div className="text-5xl">🗓️</div>
              <h1 className="mt-3 text-3xl font-black tracking-tight">Wann ist dein Test?</h1>
              <p className="mt-2 text-muted">Für den Countdown auf der Startseite. Optional – du kannst es später ändern.</p>
              <input
                type="date"
                min={dateKey()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-4 h-14 w-full rounded-2xl border border-line bg-surface-2 px-4 text-lg text-ink [color-scheme:dark]"
              />
              <h2 className="mt-8 text-xl font-bold">Tagesziel</h2>
              <p className="mt-1 text-muted">Wie viele Runden pro Tag? Erreichst du es, wächst deine 🔥 Streak.</p>
              <div className="mt-3 flex items-center justify-between rounded-2xl border border-line bg-surface p-4">
                <span className="font-semibold">{goal === 1 ? '1 Runde' : `${goal} Runden`} pro Tag</span>
                <Stepper value={goal} min={1} max={6} onChange={setGoal} />
              </div>
              <p className="mt-2 text-[13px] text-dim">Empfehlung: 3 Runden ≈ 10 Minuten am Tag.</p>
            </div>
            <div className="mt-6 flex gap-2">
              <Button variant="secondary" size="xl" onClick={() => setStep(0)}>
                Zurück
              </Button>
              <Button size="xl" className="flex-1" onClick={() => update({ version, testDate: date || null, dailyGoal: goal, onboarded: true })}>
                Los geht&apos;s!
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
