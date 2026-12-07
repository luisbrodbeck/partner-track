/** Result screen: stars, XP count-up, level-up, streak, unlocks, badges – and the big "Noch eine Runde". */
import { Crown, Flame, ListChecks, Lock, RotateCcw, Unlock } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AnswersScreen } from './Answers';
import { Stars } from '../components/Stars';
import { Bar, Button, Card, CountUp, Modal, cx } from '../components/ui';
import type { Outcome } from '../game/apply';
import { BADGE_BY_ID } from '../game/badges';
import type { Run, RunConfig, RunProgress } from '../game/model';
import { useNav } from '../game/nav';
import { levelInfo, xpForLevel } from '../game/progress';
import { topTags } from '../game/run';
import { dueCount, practiceConfig, sectionMastery } from '../game/select';
import { useGame } from '../game/store';
import { celebrate, burst } from '../lib/confetti';
import { haptic, play } from '../lib/feedback';
import { LEVEL_NAMES, SECTIONS } from '../questions/sections';
import { tagLabel } from '../questions/tags';

function headline(run: Run, o: Outcome): { title: string; emoji: string } {
  const s = o.summary;
  switch (run.config.mode) {
    case 'boss':
      return s.bossWon ? { title: 'Boss besiegt!', emoji: '👑' } : { title: 'Der Boss war stärker', emoji: '🛡️' };
    case 'sim':
      return s.accuracy >= 0.5 ? { title: 'Simulation geschafft!', emoji: '🎓' } : { title: 'Simulation beendet', emoji: '🎓' };
    case 'sprint':
      return s.stars >= 3 ? { title: 'Blitzschnell!', emoji: '⚡' } : s.stars >= 1 ? { title: 'Gut gesprintet!', emoji: '🏃' } : { title: 'Warm geworden?', emoji: '🔥' };
    default:
      return s.stars === 3
        ? { title: 'Perfekt!', emoji: '🏆' }
        : s.stars === 2
          ? { title: 'Stark gespielt!', emoji: '💪' }
          : s.stars === 1
            ? { title: 'Gut gemacht!', emoji: '👍' }
            : { title: 'Dranbleiben!', emoji: '🌱' };
  }
}

export function ResultScreen({ run, prog, outcome }: { run: Run; prog: RunProgress; outcome: Outcome }) {
  const [answersOpen, setAnswersOpen] = useState(false);
  const nav = useNav();
  const data = useGame();
  const s = outcome.summary;
  const mode = run.config.mode;
  const exam = mode === 'boss' || mode === 'sim';
  const h = headline(run, outcome);
  const leveledUp = outcome.levelAfter > outcome.levelBefore;
  const [levelModal, setLevelModal] = useState(false);
  const lines = outcome.xpLines;
  const countDelay = 600 + (exam ? 0 : 3 * 350);
  const countDur = Math.min(1800, 700 + lines.length * 180);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (s.stars === 3 || s.bossWon || mode === 'sim') timers.push(setTimeout(() => burst(), 500));
    timers.push(setTimeout(() => play('coin'), countDelay));
    if (leveledUp)
      timers.push(
        setTimeout(() => {
          setLevelModal(true);
          celebrate();
          play('levelUp');
          haptic('heavy');
        }, countDelay + countDur + 300),
      );
    else if (outcome.newBadges.length)
      timers.push(
        setTimeout(() => {
          play('badge');
          haptic('success');
        }, countDelay + countDur + 300),
      );
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* "Noch eine Runde": same section, at the newly unlocked level if there is one */
  const again: { cfg: RunConfig; label: string } | null = useMemo(() => {
    const c = run.config;
    if (c.mode === 'practice' && c.section) {
      const level = outcome.unlockedLevel ?? c.level ?? 1;
      return { cfg: { mode: 'practice', section: c.section, level }, label: outcome.unlockedLevel ? `Weiter mit ${LEVEL_NAMES[level]}` : 'Noch eine Runde' };
    }
    if (c.mode === 'sprint') {
      const level = outcome.unlockedLevel ?? c.level ?? 1;
      return { cfg: { mode: 'sprint', level }, label: outcome.unlockedLevel ? `Sprint ${LEVEL_NAMES[level]}` : 'Noch ein Sprint' };
    }
    if (c.mode === 'review' && dueCount(data, Date.now()) > 0) return { cfg: { mode: 'review' }, label: 'Weiter rächen' };
    if (c.mode === 'boss' && !s.bossWon) return { cfg: { mode: 'boss', section: c.section }, label: 'Revanche gegen den Boss' };
    if (c.mode === 'daily' || c.mode === 'review') return { cfg: practiceConfig(data), label: 'Noch eine Runde' };
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startLv = levelInfo(outcome.xpBefore);
  const endLv = levelInfo(outcome.xpBefore + outcome.xpGained);
  const mainSection = run.config.section ?? run.parts[0].section;
  const showMastery = mode === 'practice' || mode === 'sprint' || mode === 'boss';
  const sectionMeta = SECTIONS[mainSection];
  const wrongCount = s.total - s.correct;

  return (
    <div className="flex h-dvh flex-col bg-bg pt-safe">
      <div className="no-scrollbar flex-1 overflow-y-auto px-4 pb-4">
        {/* hero */}
        <div className="flex flex-col items-center pt-6 text-center">
          <motion.div initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', damping: 10, stiffness: 200 }} className="text-6xl">
            {h.emoji}
          </motion.div>
          <motion.h1 initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 }} className="mt-2 text-3xl font-black tracking-tight">
            {h.title}
          </motion.h1>
          <p className="mt-1 text-sm text-muted">
            {run.title} · {run.subtitle}
          </p>
          {!exam && (
            <div className="mt-4">
              <Stars value={s.stars} size={46} animate delay={0.5} gap={10} />
            </div>
          )}
          {exam && (
            <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.4 }} className="mt-4">
              <div className={cx('text-6xl font-black tabular', s.bossWon || (mode === 'sim' && s.accuracy >= 0.7) ? 'text-gold' : 'text-ink')}>{Math.round(s.accuracy * 100)} %</div>
              <div className="text-sm text-muted">
                richtig {mode === 'boss' && <>· zum Sieg nötig: 70 %</>}
              </div>
            </motion.div>
          )}
        </div>

        {/* score row */}
        <div className="mt-5 grid grid-cols-3 gap-2">
          <Stat label="richtig" value={`${s.correct}/${s.total}`} />
          <Stat label="Ø pro Frage" value={s.answered ? `${Math.round(s.avgMs / 1000)} s` : '–'} accent={s.answered > 0 && s.avgMs <= 45_000 ? 'text-good' : undefined} />
          {exam ? <Stat label="unbeantwortet" value={String(s.total - s.answered)} accent={s.total - s.answered > 0 ? 'text-bad' : undefined} /> : <Stat label="beste Combo" value={`🔥 ${s.maxCombo}`} />}
        </div>

        {/* XP */}
        <Card className="mt-3">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-semibold text-muted">Erfahrung</span>
            <span className="text-3xl font-black text-gold">
              +<CountUp to={outcome.xpGained} delay={countDelay} duration={countDur} /> XP
            </span>
          </div>
          <div className="mt-2 space-y-1">
            {lines.map((l, i) => (
              <motion.div key={l.label} initial={{ x: -12, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: countDelay / 1000 + i * 0.15 }} className="flex justify-between text-[14px]">
                <span className="text-ink/80">{l.label}</span>
                <span className="font-semibold tabular text-gold/90">+{l.xp}</span>
              </motion.div>
            ))}
          </div>
          <div className="mt-3">
            <div className="mb-1 flex justify-between text-[12px] font-semibold text-muted">
              <span>
                Level {endLv.level} · {outcome.titleAfter}
              </span>
              <span className="tabular">
                {endLv.into}/{xpForLevel(endLv.level)} XP
              </span>
            </div>
            <LevelBar from={startLv} to={endLv} delay={countDelay} duration={countDur} />
          </div>
        </Card>

        {/* events */}
        <div className="mt-3 space-y-2">
          {outcome.goalReached && (
            <Event delay={1.2} icon={<Flame className="text-orange-400" />} tone="orange">
              <b>Tagesziel erreicht!</b> {outcome.streakExtended ? `Streak: ${outcome.streak} ${outcome.streak === 1 ? 'Tag' : 'Tage'} 🔥` : ''}
            </Event>
          )}
          {!outcome.goalReached && outcome.roundsToday < outcome.goal && (
            <Event delay={1.2} icon={<Flame className="text-dim" />}>
              Noch <b>{outcome.goal - outcome.roundsToday}</b> {outcome.goal - outcome.roundsToday === 1 ? 'Runde' : 'Runden'} bis zum Tagesziel
            </Event>
          )}
          {outcome.unlockedLevel && (
            <Event delay={1.4} icon={<Unlock className="text-ice" />} tone="ice">
              <b>{LEVEL_NAMES[outcome.unlockedLevel]}</b> freigeschaltet: {sectionMeta.name}
            </Event>
          )}
          {outcome.bossUnlocked.map((sec) => (
            <Event key={sec} delay={1.5} icon={<Crown className="text-gold" />} tone="gold">
              <b>Boss freigeschaltet:</b> {SECTIONS[sec].name}
            </Event>
          ))}
          {outcome.avenged > 0 && (
            <Event delay={1.6} icon={<span>⚔️</span>} tone="rose">
              <b>{outcome.avenged}</b> Fehler endgültig gerächt
            </Event>
          )}
          {outcome.newBadges.map((id, i) => {
            const b = BADGE_BY_ID.get(id);
            if (!b) return null;
            return (
              <motion.div
                key={id}
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: (countDelay + countDur) / 1000 + 0.4 + i * 0.25, type: 'spring', damping: 12 }}
                className="flex items-center gap-3 rounded-2xl border border-gold/40 bg-gradient-to-r from-amber-500/15 to-fuchsia-500/10 p-3"
              >
                <span className="text-3xl">{b.icon}</span>
                <span>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-gold">Neues Abzeichen</span>
                  <span className="block font-bold">{b.name}</span>
                  <span className="block text-[12px] text-muted">{b.desc}</span>
                </span>
              </motion.div>
            );
          })}
        </div>

        {/* mastery */}
        {showMastery && (
          <Card className="mt-3">
            <div className="mb-1.5 flex justify-between text-sm">
              <span className="font-semibold">
                {sectionMeta.emoji} Mastery {sectionMeta.short}
              </span>
              <span className="tabular text-muted">
                {Math.round(outcome.masteryBefore * 100)} % → <b className="text-ink">{Math.round(outcome.masteryAfter * 100)} %</b>
              </span>
            </div>
            <Bar value={outcome.masteryAfter} color={sectionMeta.color} />
            {mode !== 'boss' && outcome.masteryAfter < 0.6 && (
              <p className="mt-1.5 flex items-center gap-1 text-[12px] text-muted">
                <Lock size={12} /> Boss ab 60 % Mastery
              </p>
            )}
          </Card>
        )}

        {/* exam evaluation */}
        {exam && <ExamBreakdown run={run} outcome={outcome} />}
        {exam && s.total - s.answered > 0 && (
          <p className="mt-3 rounded-xl bg-bad/10 p-3 text-[13px] text-rose-200">
            {s.total - s.answered} Fragen unbeantwortet. Im echten Test gibt es keinen Abzug für falsche Antworten – im Zweifel immer raten!
          </p>
        )}
      </div>

      {/* actions */}
      <div className="space-y-2 border-t border-line bg-bg/95 px-4 pt-3 pb-safe">
        {again && (
          <Button size="xl" full onClick={() => nav.start(again.cfg)}>
            <RotateCcw size={20} /> {again.label}
          </Button>
        )}
        <div className="flex gap-2">
          {(wrongCount > 0 || exam) && (
            <Button variant="secondary" size="md" className="flex-1" onClick={() => setAnswersOpen(true)}>
              <ListChecks size={16} /> {exam ? 'Lösungen' : 'Fehler ansehen'}
            </Button>
          )}
          <Button variant={again ? 'secondary' : 'primary'} size={again ? 'md' : 'xl'} className="flex-1" onClick={nav.home}>
            Zur Startseite
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {answersOpen && (
          <motion.div key="answers" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 30, stiffness: 300 }} className="fixed inset-0 z-40">
            <AnswersScreen run={run} prog={prog} onBack={() => setAnswersOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>

      <Modal open={levelModal} onClose={() => setLevelModal(false)}>
        <div className="text-sm font-bold uppercase tracking-widest text-gold">Level up!</div>
        <motion.div initial={{ scale: 0.3 }} animate={{ scale: [0.3, 1.2, 1] }} transition={{ duration: 0.6 }} className="text-grad my-2 text-7xl font-black">
          {outcome.levelAfter}
        </motion.div>
        {outcome.titleAfter !== outcome.titleBefore ? (
          <>
            <div className="text-lg font-bold">Beförderung! 🎉</div>
            <div className="mt-1 text-muted">
              {outcome.titleBefore} → <b className="text-ink">{outcome.titleAfter}</b>
            </div>
          </>
        ) : (
          <div className="text-muted">Weiter so, {outcome.titleAfter}!</div>
        )}
        {outcome.newBadges.length > 0 && <div className="mt-3 text-sm text-gold">+ {outcome.newBadges.length} neue{outcome.newBadges.length === 1 ? 's Abzeichen' : ' Abzeichen'}</div>}
        <Button full className="mt-5" onClick={() => setLevelModal(false)}>
          Weiter
        </Button>
      </Modal>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-3 text-center">
      <div className={cx('text-xl font-extrabold tabular', accent)}>{value}</div>
      <div className="text-[11px] font-medium text-muted">{label}</div>
    </div>
  );
}

function Event({ children, icon, delay, tone }: { children: ReactNode; icon: ReactNode; delay: number; tone?: 'orange' | 'ice' | 'gold' | 'rose' }) {
  const toneCls = { orange: 'border-orange-400/30 bg-orange-500/10', ice: 'border-sky-400/30 bg-sky-500/10', gold: 'border-gold/30 bg-amber-500/10', rose: 'border-rose-400/30 bg-rose-500/10' };
  return (
    <motion.div initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay }} className={cx('flex items-center gap-3 rounded-2xl border p-3 text-[14px]', tone ? toneCls[tone] : 'border-line bg-surface')}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center text-xl">{icon}</span>
      <span>{children}</span>
    </motion.div>
  );
}

/** level bar that fills from the old to the new XP; on level-up it fills to 100 %, then starts the new level */
function LevelBar({ from, to, delay, duration }: { from: ReturnType<typeof levelInfo>; to: ReturnType<typeof levelInfo>; delay: number; duration: number }) {
  const up = to.level > from.level;
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  useEffect(() => {
    const t1 = setTimeout(() => setStage(1), delay);
    const t2 = up ? setTimeout(() => setStage(2), delay + duration + 60) : undefined;
    return () => {
      clearTimeout(t1);
      if (t2) clearTimeout(t2);
    };
  }, [up, delay, duration]);
  const target = stage === 0 ? from.progress : stage === 1 ? (up ? 1 : to.progress) : to.progress;
  return (
    <div className="h-3 overflow-hidden rounded-full bg-white/10">
      <motion.div
        key={stage === 2 ? 'new' : 'old'}
        className="h-full rounded-full grad-brand"
        initial={{ width: `${(stage === 2 ? 0 : from.progress) * 100}%` }}
        animate={{ width: `${target * 100}%` }}
        transition={{ duration: stage === 1 ? duration / 1000 : 0.6, ease: 'easeOut' }}
      />
    </div>
  );
}

function ExamBreakdown({ run, outcome }: { run: Run; outcome: Outcome }) {
  const s = outcome.summary;
  const sections = run.parts.map((p) => p.section);
  return (
    <Card className="mt-3">
      <h3 className="mb-2 text-sm font-semibold text-muted">Auswertung pro Sektion</h3>
      <div className="space-y-3">
        {sections.map((sec) => {
          const t = s.bySection[sec];
          if (!t) return null;
          const meta = SECTIONS[sec];
          const acc = t.n ? t.c / t.n : 0;
          const avg = t.answered ? t.ms / t.answered / 1000 : 0;
          const tags = topTags(t.tags, 3);
          return (
            <div key={sec}>
              <div className="flex items-center justify-between text-[14px]">
                <span className="font-semibold">
                  {meta.emoji} {meta.short}
                </span>
                <span className="tabular">
                  <b>{Math.round(acc * 100)} %</b> <span className="text-muted">· {t.c}/{t.n} · Ø {t.answered ? `${Math.round(avg)} s` : '–'}</span>
                </span>
              </div>
              <Bar value={acc} color={meta.color} className="mt-1" height={6} />
              {tags.length > 0 && (
                <ul className="mt-1.5 space-y-0.5 text-[12px] text-muted">
                  {tags.map((x) => (
                    <li key={x.tag}>
                      • {tagLabel(x.tag)} <span className="text-dim">({x.count}×)</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[12px] text-dim">Mastery: {sections.map((x) => `${SECTIONS[x].short} ${Math.round(sectionMastery(useGame.getState(), x) * 100)} %`).join(' · ')}</p>
    </Card>
  );
}
