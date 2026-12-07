/** Start screen: level, XP, streak, countdown, daily goal, modes – and the big "Spielen" button. */
import { motion } from 'framer-motion';
import { CalendarDays, ChevronRight, Flame, Play, Share, Snowflake, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Bar, Button, Card, Ring, Sheet, cx, toast } from '../components/ui';
import { useNav } from '../game/nav';
import { displayStreak, freezeAvailable, levelInfo, recommendedLevel, titleFor } from '../game/progress';
import { dueCount, nextDue, practiceConfig, sectionMastery, weakestSection } from '../game/select';
import { loadActiveRun } from '../game/session';
import { useGame } from '../game/store';
import { dateKey, daysBetween, fmtDateDe, lastNDays, weekdayShort } from '../lib/date';
import { LEVEL_NAMES, SECTIONS, SIMULATIONS, sectionsForVersion, type TestVersion } from '../questions/sections';

export function useNow(interval = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), interval);
    const vis = () => document.visibilityState === 'visible' && setNow(Date.now());
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [interval]);
  return now;
}

function inText(ms: number): string {
  const m = Math.max(1, Math.round(ms / 60_000));
  if (m < 60) return `${m} Min`;
  const h = Math.round(m / 60);
  if (h < 36) return `${h} Std`;
  return `${Math.round(h / 24)} Tagen`;
}

function isIosSafariBrowser(): boolean {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  return ios && !standalone;
}

export function HomeScreen() {
  const d = useGame();
  const nav = useNav();
  const now = useNow();
  const today = dateKey(new Date(now));
  const lv = levelInfo(d.xp);
  const streak = displayStreak(d.streak, today);
  const roundsToday = d.days[today]?.rounds ?? 0;
  const goal = d.settings.dailyGoal;
  const goalDone = roundsToday >= goal;
  const weakest = weakestSection(d);
  const playCfg = practiceConfig(d, weakest);
  const due = dueCount(d, now);
  const nd = nextDue(d);
  const dailyDone = d.daily?.date === today;
  const [streakSheet, setStreakSheet] = useState(false);
  const [simSheet, setSimSheet] = useState(false);
  const [resume, setResume] = useState(() => loadActiveRun());
  const [installHint, setInstallHint] = useState(() => isIosSafariBrowser() && localStorage.getItem('pt-install-hint') !== 'off');
  const sprintLevel = recommendedLevel(d.sections.sprint.stars);

  const countdown = useMemo(() => {
    if (!d.settings.testDate) return null;
    const n = daysBetween(today, d.settings.testDate);
    if (n > 1) return { big: String(n), text: 'Tage bis zum Test', sub: fmtDateDe(d.settings.testDate) };
    if (n === 1) return { big: '1', text: 'Tag – morgen ist Testtag!', sub: 'Heute locker üben, früh schlafen.' };
    if (n === 0) return { big: '🍀', text: 'Heute ist Testtag!', sub: 'Ruhig bleiben, nichts leer lassen. Viel Erfolg!' };
    return { big: '✓', text: 'Test vorbei?', sub: 'Neues Datum im Profil setzen.' };
  }, [d.settings.testDate, today]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="no-scrollbar flex-1 overflow-y-auto px-4 pt-safe pb-4">
        {/* header */}
        <div className="flex items-center gap-3 pt-1">
          <Ring value={lv.progress} size={58} stroke={5} color="url(#lvgrad)">
            <svg width="0" height="0" className="absolute">
              <defs>
                <linearGradient id="lvgrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#8b5cf6" />
                  <stop offset="100%" stopColor="#f97316" />
                </linearGradient>
              </defs>
            </svg>
            <span className="text-lg font-black">{lv.level}</span>
          </Ring>
          <button type="button" className="min-w-0 flex-1 text-left" onClick={() => nav.setTab('profile')}>
            <div className="truncate text-lg font-extrabold leading-tight">{titleFor(lv.level)}</div>
            <div className="text-[12px] text-muted tabular">
              Level {lv.level} · {lv.into}/{lv.need} XP
            </div>
          </button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => setStreakSheet(true)}
            className={cx('flex items-center gap-1.5 rounded-full px-3.5 py-2 text-lg font-black tabular', goalDone ? 'bg-orange-500/20 text-orange-300' : 'bg-surface-2 text-muted')}
            aria-label="Streak"
          >
            <Flame size={22} className={goalDone ? 'fill-orange-400 text-orange-400' : ''} />
            {streak}
          </motion.button>
        </div>

        {resume && (
          <Card className="mt-4 border-gold/40 bg-amber-500/10">
            <div className="text-sm font-semibold">⏸ Unterbrochen: {resume.run.title}</div>
            <p className="mt-0.5 text-[12px] text-muted">Die Uhr läuft weiter – wie im echten Test.</p>
            <div className="mt-3 flex gap-2">
              <Button size="md" variant="gold" className="flex-1" onClick={() => nav.resume(resume.run, resume.prog)}>
                Fortsetzen
              </Button>
              <Button
                size="md"
                variant="secondary"
                onClick={() => {
                  localStorage.removeItem('partner-track-active-run');
                  setResume(null);
                }}
              >
                Verwerfen
              </Button>
            </div>
          </Card>
        )}

        {installHint && (
          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-sky-400/30 bg-sky-500/10 p-3 text-[13px]">
            <Share size={18} className="mt-0.5 shrink-0 text-sky-300" />
            <span className="flex-1">
              <b>Als App installieren:</b> In Safari auf „Teilen“ tippen, dann „Zum Home-Bildschirm“. Läuft danach auch offline.
            </span>
            <button
              type="button"
              aria-label="Hinweis schließen"
              onClick={() => {
                localStorage.setItem('pt-install-hint', 'off');
                setInstallHint(false);
              }}
            >
              <X size={16} className="text-muted" />
            </button>
          </div>
        )}

        {/* countdown + daily goal */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Card onClick={() => (countdown ? undefined : nav.setTab('profile'))} className="flex flex-col justify-between">
            <CalendarDays size={18} className="text-ice" />
            {countdown ? (
              <div className="mt-2">
                <div className="text-3xl font-black tabular">{countdown.big}</div>
                <div className="text-[13px] font-semibold leading-tight">{countdown.text}</div>
                <div className="mt-0.5 text-[11px] text-muted">{countdown.sub}</div>
              </div>
            ) : (
              <div className="mt-2">
                <div className="text-[15px] font-bold leading-tight">Testtag festlegen</div>
                <div className="mt-0.5 flex items-center text-[12px] text-muted">
                  für den Countdown <ChevronRight size={14} />
                </div>
              </div>
            )}
          </Card>
          <Card onClick={() => setStreakSheet(true)} className="flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-muted">Tagesziel</span>
              {freezeAvailable(d.streak, today) ? <Snowflake size={15} className="text-ice" /> : <Snowflake size={15} className="text-dim" />}
            </div>
            <div className="mt-2 flex items-center gap-3">
              <Ring value={roundsToday / goal} size={50} stroke={6} color={goalDone ? '#fb923c' : '#a78bfa'}>
                <span className="text-[13px] font-bold tabular">
                  {Math.min(roundsToday, 99)}/{goal}
                </span>
              </Ring>
              <div className="text-[13px] font-semibold leading-tight">
                {goalDone ? (
                  <span className="text-orange-300">Geschafft! 🔥</span>
                ) : (
                  <>
                    Noch {goal - roundsToday} {goal - roundsToday === 1 ? 'Runde' : 'Runden'}
                  </>
                )}
              </div>
            </div>
          </Card>
        </div>

        {/* modes */}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <ModeTile
            emoji="📅"
            title="Tages-Challenge"
            sub={dailyDone ? `✓ ${d.daily?.correct}/5 · morgen neu` : '5 Fragen · bis +80 XP'}
            accent="#38bdf8"
            done={dailyDone}
            badge={dailyDone ? undefined : 'Bonus'}
            onClick={() => (dailyDone ? toast('Heute erledigt – morgen wartet eine neue Challenge.') : nav.start({ mode: 'daily' }))}
          />
          <ModeTile
            emoji="⚔️"
            title="Revanche"
            sub={due > 0 ? `${due} ${due === 1 ? 'Fehler wartet' : 'Fehler warten'} auf Rache` : nd ? `Nächste in ${inText(nd - now)}` : 'Keine offenen Fehler'}
            accent="#f43f5e"
            badge={due > 0 ? String(due) : undefined}
            done={due === 0}
            onClick={() => (due > 0 ? nav.start({ mode: 'review' }) : toast(nd ? `Deine Fehler kommen in ${inText(nd - now)} zurück.` : 'Noch keine Fehler gesammelt – spiel eine Runde!'))}
          />
          <ModeTile emoji="⚡" title="Kopfrechen-Sprint" sub={`60 Sek. · ${LEVEL_NAMES[sprintLevel]}`} accent="#fbbf24" onClick={() => nav.start({ mode: 'sprint', level: sprintLevel })} />
          <ModeTile emoji="🎓" title="Simulation" sub="Endgegner: voller Test" accent="#a78bfa" onClick={() => setSimSheet(true)} />
        </div>

        {/* sections */}
        <div className="mb-2 mt-6 flex items-center justify-between px-1">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Deine Sektionen</h3>
          <button type="button" className="flex items-center text-xs font-semibold text-muted" onClick={() => nav.setTab('map')}>
            Skill-Map <ChevronRight size={14} />
          </button>
        </div>
        <Card className="space-y-3">
          {['sprint' as const, ...sectionsForVersion(d.settings.version)].map((sid) => {
            const s = SECTIONS[sid];
            const m = sectionMastery(d, sid);
            return (
              <button key={sid} type="button" className="block w-full text-left" onClick={() => nav.setTab('map')}>
                <div className="mb-1 flex items-center justify-between text-[13px]">
                  <span className="font-semibold">
                    {s.emoji} {s.short}
                    {sid === weakest && <span className="ml-2 rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-muted">FOKUS</span>}
                  </span>
                  <span className="tabular text-muted">{Math.round(m * 100)} %</span>
                </div>
                <Bar value={m} color={s.color} height={6} />
              </button>
            );
          })}
        </Card>
      </div>

      {/* big play button (thumb zone) */}
      <div className="px-4 pt-2 pb-3">
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={() => nav.start(playCfg)}
          className="grad-brand relative flex h-[72px] w-full items-center gap-4 overflow-hidden rounded-3xl px-5 text-left shadow-xl shadow-fuchsia-900/40"
        >
          <motion.span
            className="absolute inset-0 bg-white/10"
            initial={{ x: '-100%' }}
            animate={{ x: '120%' }}
            transition={{ repeat: Infinity, duration: 2.6, repeatDelay: 2.2, ease: 'easeInOut' }}
            style={{ skewX: -20 }}
          />
          <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20">
            <Play size={26} className="fill-white text-white" />
          </span>
          <span className="relative min-w-0 flex-1">
            <span className="block text-2xl font-black leading-none text-white">Spielen</span>
            <span className="mt-1 block truncate text-[13px] font-medium text-white/85">
              {SECTIONS[weakest].emoji} {SECTIONS[weakest].short} · {LEVEL_NAMES[playCfg.level ?? 1]} – dein Fokus
            </span>
          </span>
        </motion.button>
      </div>

      <StreakSheet open={streakSheet} onClose={() => setStreakSheet(false)} />
      <Sheet open={simSheet} onClose={() => setSimSheet(false)} title="Simulation – der Endgegner">
        <p className="mb-4 text-sm text-muted">Echte Bedingungen: alle Tests am Stück, Zeitlimit pro Test, kein Zurück, kein Feedback. Danach: Auswertung pro Sektion mit Fehlerarten.</p>
        <div className="space-y-3">
          {(['A', 'B'] as TestVersion[]).map((v) => {
            const sim = SIMULATIONS[v];
            const best = d.sims.filter((x) => x.version === v).reduce((m, x) => Math.max(m, x.n ? x.c / x.n : 0), -1);
            return (
              <Card
                key={v}
                onClick={() => {
                  setSimSheet(false);
                  nav.start({ mode: 'sim', version: v });
                }}
                className="flex items-center gap-3"
              >
                <span className="text-3xl">{v === 'A' ? '🇪🇺' : '🧩'}</span>
                <span className="flex-1">
                  <span className="block font-bold">{sim.name}</span>
                  <span className="block text-[13px] text-muted">{sim.blurb}</span>
                  <span className="mt-1 block text-[12px] text-muted">{sim.parts.map((p) => SECTIONS[p.section].short).join(' → ')}</span>
                  {best >= 0 && <span className="mt-1 block text-[12px] font-semibold text-gold">Bestes Ergebnis: {Math.round(best * 100)} %</span>}
                </span>
                <ChevronRight className="text-muted" />
              </Card>
            );
          })}
        </div>
        <p className="mt-4 text-[12px] text-dim">Tipp: Plane 35–40 Minuten ohne Unterbrechung ein. Taschenrechner, Stift und Papier sind im echten Test erlaubt.</p>
      </Sheet>
    </div>
  );
}

function ModeTile(props: { emoji: string; title: string; sub: string; accent: string; onClick: () => void; badge?: string; done?: boolean }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.96 }}
      onClick={props.onClick}
      className={cx('relative flex min-h-[104px] flex-col justify-between rounded-2xl border border-line bg-surface p-3.5 text-left', props.done && 'opacity-60')}
      style={{ backgroundImage: `radial-gradient(120% 90% at 100% 0%, ${props.accent}22, transparent 60%)` }}
    >
      <span className="text-2xl">{props.emoji}</span>
      <span>
        <span className="block text-[15px] font-bold leading-tight">{props.title}</span>
        <span className="mt-0.5 block text-[12px] leading-snug text-muted">{props.sub}</span>
      </span>
      {props.badge && (
        <span className="absolute right-3 top-3 rounded-full px-2 py-0.5 text-[11px] font-black text-slate-900" style={{ background: props.accent }}>
          {props.badge}
        </span>
      )}
    </motion.button>
  );
}

function StreakSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const d = useGame();
  const today = dateKey();
  const streak = displayStreak(d.streak, today);
  const goal = d.settings.dailyGoal;
  const days = lastNDays(7, today);
  const freezeOk = freezeAvailable(d.streak, today);
  return (
    <Sheet open={open} onClose={onClose}>
      <div className="flex flex-col items-center text-center">
        <motion.div animate={{ scale: [1, 1.12, 1] }} transition={{ repeat: Infinity, duration: 1.6 }} className="text-6xl">
          🔥
        </motion.div>
        <div className="mt-1 text-4xl font-black tabular">{streak}</div>
        <div className="text-muted">{streak === 1 ? 'Tag in Folge' : 'Tage in Folge'} · Rekord {Math.max(d.streak.best, streak)}</div>
      </div>
      <div className="mt-5 flex justify-between">
        {days.map((k) => {
          const r = d.days[k]?.rounds ?? 0;
          const ok = r >= goal;
          const frozen = d.streak.freezes.includes(k);
          return (
            <div key={k} className="flex flex-col items-center gap-1">
              <span
                className={cx(
                  'flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold',
                  ok ? 'bg-orange-500 text-white' : frozen ? 'bg-sky-500/30 text-sky-200' : r > 0 ? 'bg-white/15 text-ink' : 'bg-white/5 text-dim',
                  k === today && 'ring-2 ring-white/40',
                )}
              >
                {ok ? '🔥' : frozen ? '❄️' : r || ''}
              </span>
              <span className="text-[11px] text-muted">{weekdayShort(k)}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-5 space-y-2 text-[14px]">
        <p className="rounded-xl bg-surface-2 p-3">
          🎯 Spiele jeden Tag <b>{goal} Runden</b>, um deine Streak zu verlängern. Eine Runde dauert 2–4 Minuten.
        </p>
        <p className="rounded-xl bg-surface-2 p-3">
          ❄️ <b>Streak-Freeze:</b> Einmal pro Woche rettet ein Freeze automatisch einen verpassten Tag.{' '}
          {freezeOk ? <span className="text-sky-300">Diese Woche noch verfügbar.</span> : <span className="text-muted">Diese Woche schon genutzt – ab Montag wieder da.</span>}
        </p>
        {d.streak.freezes.length > 0 && <p className="px-1 text-[12px] text-dim">Zuletzt eingefroren: {fmtDateDe(d.streak.freezes[d.streak.freezes.length - 1])}</p>}
        <p className="px-1 text-[12px] text-dim">Das Tagesziel kannst du im Profil ändern.</p>
      </div>
      <div className="mt-4">
        <Button full variant="secondary" onClick={onClose}>
          Schließen
        </Button>
      </div>
    </Sheet>
  );
}

