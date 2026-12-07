/** The play screen for every mode: practice round, sprint, daily, revenge, boss and simulation. */
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Clock, Flame, Lightbulb, Swords, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MultiList, NumPad, NumericDisplay, OptionList, QuestionBody, correctText, parseRaw } from '../components/Question';
import { Button, Modal, Ring, cx } from '../components/ui';
import type { Response, Run, RunProgress } from '../game/model';
import { useNav } from '../game/nav';
import { SPEED_LIMIT_MS, comboMultiplier, sumXp } from '../game/progress';
import { advance, beginPart, currentItem, isExam, startProgress, submitAnswer, timeUp } from '../game/run';
import { clearActiveRun, saveActiveRun } from '../game/session';
import { haptic, play } from '../lib/feedback';
import { nb } from '../lib/format';
import { LEVEL_NAMES, SECTIONS, SIMULATIONS } from '../questions/sections';

function mmss(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function RoundScreen({ run, initial }: { run: Run; initial?: RunProgress }) {
  const [prog, setProg] = useState<RunProgress>(() => initial ?? startProgress(run, Date.now()));
  const [now, setNow] = useState(() => Date.now());
  const [chosen, setChosen] = useState<number | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [raw, setRaw] = useState('');
  const [flash, setFlash] = useState<{ ok: boolean; id: number } | null>(null);
  const [xpPop, setXpPop] = useState<{ xp: number; id: number } | null>(null);
  const [comboPop, setComboPop] = useState<{ mult: number; id: number } | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const finish = useNav((s) => s.finish);
  const home = useNav((s) => s.home);
  const scrollRef = useRef<HTMLDivElement>(null);
  const finished = useRef(false);

  const exam = isExam(run);
  const sprint = run.config.mode === 'sprint';
  const item = currentItem(run, prog);
  const q = item?.q ?? null;
  const part = run.parts[prog.part];
  const last = prog.answers[prog.answers.length - 1];
  const reveal = prog.phase === 'feedback';

  /* ---- keep the screen on during long exam runs (best effort) ---- */
  useEffect(() => {
    if (!exam || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = () =>
      navigator.wakeLock
        .request('screen')
        .then((l) => {
          if (cancelled) void l.release();
          else lock = l;
        })
        .catch(() => undefined);
    void acquire();
    const onVis = () => document.visibilityState === 'visible' && void acquire();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      void lock?.release().catch(() => undefined);
    };
  }, [exam]);

  /* ---- clock ---- */
  useEffect(() => {
    if (prog.phase === 'done' || prog.phase === 'part-intro') return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [prog.phase]);

  useEffect(() => {
    if (prog.deadline !== null && now >= prog.deadline && (prog.phase === 'question' || prog.phase === 'feedback')) {
      if (exam) haptic('heavy');
      setProg((p) => timeUp(run, p, Date.now()));
      resetInputs();
    }
  }, [now, prog.deadline, prog.phase, exam, run]);

  /* ---- persistence & finishing ---- */
  useEffect(() => {
    if (prog.phase === 'done') {
      if (!finished.current) {
        finished.current = true;
        finish(run, prog);
      }
      return;
    }
    if (exam) saveActiveRun(run, prog);
  }, [prog, run, exam, finish]);

  /* ---- sprint: auto-advance after a short flash ---- */
  useEffect(() => {
    if (!sprint || prog.phase !== 'feedback') return;
    const t = setTimeout(() => next(), last?.correct ? 550 : 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sprint, prog.phase, prog.answers.length]);

  function resetInputs() {
    setChosen(null);
    setPicked([]);
    setRaw('');
    scrollRef.current?.scrollTo({ top: 0 });
  }

  function submit(r: Response) {
    if (!q || prog.phase !== 'question') return;
    const t = Date.now();
    const nextProg = submitAnswer(run, prog, r, t);
    const rec = nextProg.answers[nextProg.answers.length - 1];
    if (run.feedback) {
      setFlash({ ok: rec.correct, id: t });
      if (rec.correct) {
        haptic('success');
        const xp = sumXp(rec.xp);
        if (xp) setXpPop({ xp, id: t });
        const m = comboMultiplier(rec.comboAfter);
        if (m > comboMultiplier(prog.combo)) {
          setComboPop({ mult: m, id: t });
          play('combo');
        } else play('correct');
      } else {
        haptic('error');
        play('wrong');
      }
    } else {
      haptic('light');
      resetInputs();
    }
    setProg(nextProg);
  }

  function next() {
    resetInputs();
    setProg((p) => (p.phase === 'feedback' ? advance(run, p, Date.now()) : p));
  }

  function exit() {
    if (exam) clearActiveRun();
    home();
  }

  const hasProgress = prog.answers.length > 0 || exam;

  /* ---------------- part intro (boss / simulation) ---------------- */
  if (prog.phase === 'part-intro') {
    const s = SECTIONS[part.section];
    const isSim = run.config.mode === 'sim';
    // did the clock run out in the previous part? (like the real test: unanswered = wrong)
    const prevMissed = prog.part > 0 ? prog.answers.filter((a) => a.part === prog.part - 1 && a.response === null).length : 0;
    return (
      <div className="flex h-dvh flex-col bg-bg pt-safe">
        <div className="flex items-center justify-between px-4">
          <button type="button" onClick={() => (prog.answers.length ? setConfirmExit(true) : exit())} className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2" aria-label="Schließen">
            <X size={20} />
          </button>
          <span className="text-sm font-semibold text-muted">{isSim ? `Teil ${prog.part + 1} von ${run.parts.length}` : 'Boss-Runde'}</span>
          <span className="w-10" />
        </div>
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          {prevMissed > 0 && (
            <p className="mb-5 rounded-xl border border-bad/30 bg-bad/10 px-3 py-2 text-[14px] text-ink/90">
              ⏱️ Zeit für {SECTIONS[run.parts[prog.part - 1].section].short} abgelaufen – {prevMissed} {prevMissed === 1 ? 'Frage' : 'Fragen'} ohne Antwort.
            </p>
          )}
          <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mb-4 text-6xl">
            {isSim ? s.emoji : '👑'}
          </motion.div>
          <p className="text-sm font-semibold uppercase tracking-wider text-muted">{isSim ? SIMULATIONS[run.config.version ?? 'A'].name : 'Echte Testbedingungen'}</p>
          <h1 className="mt-1 text-3xl font-extrabold">{s.name}</h1>
          <p className="mt-2 text-lg text-ink/90">
            {part.items.length} Fragen · {Math.round((part.limitMs ?? 0) / 60000)} Minuten
          </p>
          <ul className="mt-6 w-full max-w-sm space-y-2 text-left text-[15px]">
            <li className="flex gap-3 rounded-xl bg-surface-2 p-3">⏱️ <span>Ziel: ca. {Math.round((part.limitMs ?? 0) / part.items.length / 1000)} Sek. pro Frage</span></li>
            <li className="flex gap-3 rounded-xl bg-surface-2 p-3">↩️ <span>Kein Zurück, kein Feedback bis zum Ende</span></li>
            <li className="flex gap-3 rounded-xl bg-surface-2 p-3">🎯 <span>Falsche Antworten kosten nichts – nie leer lassen, im Zweifel raten</span></li>
            <li className="flex gap-3 rounded-xl bg-surface-2 p-3">💡 <span>{s.strategy}</span></li>
          </ul>
        </div>
        <div className="px-4 pb-safe">
          <Button
            size="xl"
            full
            variant={isSim ? 'primary' : 'gold'}
            onClick={() => {
              play('boss');
              const t = Date.now();
              setNow(t);
              setProg((p) => beginPart(run, p, t));
            }}
          >
            {prog.part === 0 ? 'Start' : 'Weiter zum nächsten Teil'}
          </Button>
        </div>
        <ExitModal open={confirmExit} onStay={() => setConfirmExit(false)} onExit={exit} exam />
      </div>
    );
  }

  if (!q || !item) return <div className="h-dvh bg-bg" />;

  /* ---------------- header data ---------------- */
  const remaining = prog.deadline !== null ? prog.deadline - now : null;
  const qElapsed = Math.max(0, now - prog.qStart);
  const total = part.items.length;
  const answersInPart = prog.answers.filter((a) => a.part === prog.part);
  const runXp = prog.answers.reduce((s, a) => s + sumXp(a.xp), 0);
  const mult = comboMultiplier(prog.combo);
  const s = SECTIONS[q.section];
  const lowTime = exam && remaining !== null && remaining < 60_000;

  let timer: ReactNode = null;
  if (sprint && remaining !== null) {
    const v = remaining / (run.sprintMs ?? 60000);
    timer = (
      <Ring value={v} size={48} stroke={5} color={remaining < 10_000 ? '#f43f5e' : '#fbbf24'}>
        <span className="text-sm font-bold tabular">{Math.ceil(remaining / 1000)}</span>
      </Ring>
    );
  } else if (exam && remaining !== null) {
    timer = (
      <span className={cx('flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold tabular', lowTime ? 'bg-bad/20 text-rose-300' : 'bg-surface-2')}>
        <Clock size={15} /> {mmss(remaining)}
      </span>
    );
  } else if (!exam) {
    const v = Math.min(1, qElapsed / SPEED_LIMIT_MS);
    const over = qElapsed >= SPEED_LIMIT_MS;
    timer = (
      <Ring value={reveal ? Math.min(1, (last?.ms ?? 0) / SPEED_LIMIT_MS) : v} size={44} stroke={4} color={over ? '#64748b' : v > 0.75 ? '#f97316' : '#22c55e'}>
        <span className={cx('text-[12px] font-bold tabular', over && 'text-dim')}>{over ? '45+' : Math.floor((reveal ? last?.ms ?? 0 : qElapsed) / 1000)}</span>
      </Ring>
    );
  }

  const canSubmitMulti = q.type === 'multi' && picked.length > 0;
  const canSubmitNum = q.type === 'numeric' && Number.isFinite(parseRaw(raw));

  return (
    <div className="relative flex h-dvh flex-col bg-bg pt-safe">
      {/* flash */}
      <AnimatePresence>
        {flash && (
          <motion.div
            key={flash.id}
            className="pointer-events-none fixed inset-0 z-40"
            initial={{ opacity: 0.9 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.7 }}
            style={{ boxShadow: `inset 0 0 90px 10px ${flash.ok ? 'rgba(34,197,94,0.55)' : 'rgba(244,63,94,0.55)'}` }}
            onAnimationComplete={() => setFlash(null)}
          />
        )}
      </AnimatePresence>

      {/* header */}
      <div className="flex items-center gap-3 px-4 pb-2">
        <button
          type="button"
          onClick={() => (hasProgress ? setConfirmExit(true) : exit())}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-2"
          aria-label="Runde beenden"
        >
          <X size={20} />
        </button>
        <div className="min-w-0 flex-1">
          {sprint ? (
            <div className="flex items-center gap-2 text-sm font-semibold">
              <span className="text-good">✓ {prog.answers.filter((a) => a.correct).length}</span>
              <span className="text-dim">·</span>
              <span className="text-muted">{prog.answers.length} beantwortet</span>
            </div>
          ) : exam ? (
            <div>
              <div className="mb-1 flex justify-between text-[12px] font-semibold text-muted">
                <span>
                  {s.short} · Frage {prog.index + 1}/{total}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-white/60 transition-all" style={{ width: `${(answersInPart.length / total) * 100}%` }} />
              </div>
            </div>
          ) : (
            <div className="flex gap-1.5">
              {part.items.map((_, i) => {
                const a = prog.answers.find((x) => x.part === prog.part && x.index === i);
                return (
                  <motion.div
                    key={i}
                    className={cx('h-2 flex-1 rounded-full', a ? (a.correct ? 'bg-good' : 'bg-bad') : i === prog.index ? 'bg-white/45' : 'bg-white/12')}
                    animate={a ? { scaleY: [1, 1.8, 1] } : {}}
                  />
                );
              })}
            </div>
          )}
        </div>
        {timer}
      </div>

      {/* sub header: section, combo, xp */}
      <div className="flex items-center justify-between px-4 pb-2">
        <span className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold" style={{ background: `${s.color}22`, color: s.color }}>
          {s.emoji} {s.short}
          {!exam && <span className="opacity-80">· {LEVEL_NAMES[q.difficulty]}</span>}
        </span>
        {!exam && (
          <div className="flex items-center gap-2">
            <AnimatePresence mode="popLayout">
              {prog.combo >= 2 && (
                <motion.span
                  key={mult}
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.4, opacity: 0 }}
                  className={cx(
                    'flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold',
                    mult >= 3 ? 'grad-gold text-slate-900' : mult === 2 ? 'bg-brand-2/25 text-orange-300' : 'bg-white/10 text-muted',
                  )}
                >
                  <Flame size={13} /> {prog.combo}
                  {mult > 1 && <span>· ×{mult}</span>}
                </motion.span>
              )}
            </AnimatePresence>
            <span className="relative rounded-full bg-surface-2 px-2.5 py-1 text-[12px] font-bold text-gold tabular">
              {runXp} XP
              <AnimatePresence>
                {xpPop && (
                  <motion.span
                    key={xpPop.id}
                    className="absolute -bottom-1 right-0 whitespace-nowrap text-sm font-extrabold text-gold"
                    initial={{ y: 0, opacity: 1 }}
                    animate={{ y: 34, opacity: 0 }}
                    transition={{ duration: 1.1 }}
                    onAnimationComplete={() => setXpPop(null)}
                  >
                    +{xpPop.xp}
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
          </div>
        )}
      </div>

      {lowTime && (
        <div className="mx-4 mb-2 flex items-center gap-2 rounded-xl bg-bad/15 px-3 py-2 text-[13px] font-semibold text-rose-200">
          <AlertTriangle size={16} /> Unter 1 Minute: Rest lieber raten als leer lassen!
        </div>
      )}

      {/* combo banner */}
      <AnimatePresence>
        {comboPop && (
          <motion.div
            key={comboPop.id}
            className="pointer-events-none fixed inset-x-0 top-1/3 z-40 flex justify-center"
            initial={{ scale: 0.3, opacity: 0 }}
            animate={{ scale: [0.3, 1.15, 1], opacity: [0, 1, 1, 0] }}
            transition={{ duration: 1.3, times: [0, 0.3, 0.7, 1] }}
            onAnimationComplete={() => setComboPop(null)}
          >
            <span className={cx('rounded-3xl px-6 py-3 text-3xl font-black shadow-2xl', comboPop.mult >= 3 ? 'grad-gold text-slate-900' : 'grad-brand text-white')}>
              Combo ×{comboPop.mult}! 🔥
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* question + options (scrolls) */}
      <div ref={scrollRef} className="no-scrollbar flex-1 overflow-y-auto px-4">
        <div className="flex min-h-full flex-col pb-4">
          <AnimatePresence mode="wait">
            <motion.div key={`${prog.part}-${prog.index}`} initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -40, opacity: 0 }} transition={{ duration: 0.22 }} className="flex flex-1 flex-col">
              {item.reviewKey && (
                <span className="mb-2 flex w-fit items-center gap-1.5 rounded-full bg-rose-500/15 px-2.5 py-1 text-[12px] font-bold text-rose-300">
                  <Swords size={13} /> Revanche · +10 XP extra
                </span>
              )}
              <QuestionBody q={q} />
              <div className="mt-auto pt-5">
                {q.type === 'single' && (
                  <OptionList
                    q={q}
                    chosen={reveal ? (last?.response?.kind === 'single' ? last.response.index : null) : chosen}
                    reveal={reveal}
                    onPick={(i) => {
                      if (exam) {
                        haptic('light');
                        setChosen(i);
                      } else submit({ kind: 'single', index: i });
                    }}
                  />
                )}
                {q.type === 'multi' && (
                  <MultiList
                    q={q}
                    picked={reveal ? (last?.response?.kind === 'multi' ? last.response.indices : []) : picked}
                    reveal={reveal}
                    onToggle={(i) => {
                      haptic('light');
                      setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i].sort()));
                    }}
                  />
                )}
                {q.type === 'numeric' && reveal && (
                  <NumericDisplay q={q} raw={last?.response?.kind === 'numeric' ? last.response.raw : ''} reveal correct={last?.correct} />
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* bottom panel */}
      <AnimatePresence mode="wait">
        {reveal && !sprint && last ? (
          <FeedbackPanel key="fb" correct={last.correct} xp={sumXp(last.xp)} answer={correctText(q)} explanation={q.explanation} trap={q.trap} onNext={next} />
        ) : reveal && sprint && last && !last.correct ? (
          <motion.div key="sprint-fb" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="px-4 pb-safe">
            <div className="rounded-2xl bg-bad/15 px-4 py-3 text-center text-sm font-semibold text-rose-200">Richtig wäre: {correctText(q)}</div>
          </motion.div>
        ) : q.type === 'numeric' && !reveal ? (
          <motion.div key="pad" className="space-y-2 border-t border-line bg-surface/60 px-4 pt-3 pb-safe">
            <NumericDisplay q={q} raw={raw} reveal={false} />
            <NumPad raw={raw} onChange={setRaw} />
            <Button size="lg" full disabled={!canSubmitNum} onClick={() => submit({ kind: 'numeric', value: parseRaw(raw), raw })}>
              {exam ? 'Weiter' : 'Prüfen'}
            </Button>
          </motion.div>
        ) : q.type === 'multi' && !reveal ? (
          <div key="multi" className="px-4 pt-2 pb-safe">
            <Button size="lg" full disabled={!canSubmitMulti} onClick={() => submit({ kind: 'multi', indices: picked })}>
              {exam ? 'Weiter' : `Prüfen${picked.length ? ` (${picked.length} gewählt)` : ''}`}
            </Button>
          </div>
        ) : q.type === 'single' && exam ? (
          <div key="exam-next" className="px-4 pt-2 pb-safe">
            <Button size="lg" full disabled={chosen === null} onClick={() => chosen !== null && submit({ kind: 'single', index: chosen })}>
              {prog.index + 1 < total ? 'Weiter' : prog.part + 1 < run.parts.length ? 'Teil abschließen' : 'Abgeben'}
            </Button>
          </div>
        ) : (
          <div key="spacer" className="pb-safe" />
        )}
      </AnimatePresence>

      <ExitModal open={confirmExit} onStay={() => setConfirmExit(false)} onExit={exit} exam={exam} />
    </div>
  );
}

function FeedbackPanel(props: { correct: boolean; xp: number; answer: string; explanation: string; trap: string; onNext: () => void }) {
  const [praise] = useState(pickPraise);
  return (
    <motion.div
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', damping: 28, stiffness: 300 }}
      className={cx('rounded-t-3xl border-t-2 px-4 pt-4 pb-safe', props.correct ? 'border-good bg-[#0f2a1c]' : 'border-bad bg-[#2a1018]')}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className={cx('text-xl font-extrabold', props.correct ? 'text-green-300' : 'text-rose-300')}>
          {props.correct ? praise : 'Nicht ganz …'}
        </span>
        {props.correct && props.xp > 0 && <span className="rounded-full bg-gold/20 px-2.5 py-1 text-sm font-bold text-gold">+{props.xp} XP</span>}
      </div>
      <div className="no-scrollbar max-h-[34dvh] space-y-2.5 overflow-y-auto">
        {!props.correct && (
          <p className="text-[15px]">
            Richtig: <span className="font-bold text-green-300">{props.answer}</span>
          </p>
        )}
        <p className="whitespace-pre-line text-[14px] leading-relaxed text-ink/90">{nb(props.explanation)}</p>
        <p className="flex gap-2 rounded-xl bg-black/25 p-2.5 text-[13px] leading-snug text-amber-200">
          <Lightbulb size={16} className="mt-0.5 shrink-0" />
          <span>{nb(props.trap.replace(/^Falle:\s*/, ''))}</span>
        </p>
      </div>
      <Button size="lg" full variant={props.correct ? 'good' : 'secondary'} className="mt-3" onClick={props.onNext}>
        Weiter
      </Button>
    </motion.div>
  );
}

const PRAISE = ['Richtig!', 'Stark!', 'Sauber!', 'Genau!', 'Treffer!', 'Top!'];
function pickPraise(): string {
  return PRAISE[Math.floor(Math.random() * PRAISE.length)];
}

function ExitModal(props: { open: boolean; onStay: () => void; onExit: () => void; exam?: boolean }) {
  return (
    <Modal open={props.open} onClose={props.onStay}>
      <div className="mb-2 text-4xl">🚪</div>
      <h2 className="text-xl font-bold">{props.exam ? 'Test abbrechen?' : 'Runde abbrechen?'}</h2>
      <p className="mt-2 text-sm text-muted">
        {props.exam ? 'Im echten Test gibt es kein Pausieren. Dein Ergebnis wird nicht gewertet.' : 'Diese Runde wird nicht gewertet – die XP dieser Runde gehen verloren.'}
      </p>
      <div className="mt-5 flex flex-col gap-2">
        <Button full onClick={props.onStay}>
          Weiterspielen
        </Button>
        <Button full variant="ghost" onClick={props.onExit}>
          Abbrechen
        </Button>
      </div>
    </Modal>
  );
}
