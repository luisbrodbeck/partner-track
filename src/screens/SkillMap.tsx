/** Skill map: per section three levels (unlocked with stars) + a boss node (unlocked at 60 % mastery). */
import { motion } from 'framer-motion';
import { ChevronRight, Crown, Info, Lock } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Stars } from '../components/Stars';
import { Bar, Card, ScreenHeader, SectionTitle, Sheet, cx, toast } from '../components/ui';
import { totalStarsOf } from '../game/badges';
import { useNav } from '../game/nav';
import { BOSS_UNLOCK, levelUnlocked } from '../game/progress';
import { bossUnlocked, sectionMastery } from '../game/select';
import { useGame } from '../game/store';
import { LEVEL_NAMES, SECTIONS, SIMULATIONS, TEST_SECTIONS, sectionsForVersion, type TestVersion } from '../questions/sections';
import type { Difficulty, SectionId } from '../questions/types';

export function SkillMapScreen() {
  const d = useGame();
  const nav = useNav();
  const [info, setInfo] = useState<SectionId | null>(null);
  const mine = sectionsForVersion(d.settings.version);
  const others = TEST_SECTIONS.filter((s) => !mine.includes(s));

  const startLevel = (sid: SectionId, lv: Difficulty) => {
    if (sid === 'sprint') nav.start({ mode: 'sprint', level: lv });
    else nav.start({ mode: 'practice', section: sid, level: lv });
  };

  const renderSection = (sid: SectionId, dim = false) => {
    const s = SECTIONS[sid];
    const sp = d.sections[sid];
    const m = sectionMastery(d, sid);
    const bossOpen = bossUnlocked(d, sid);
    return (
      <Card key={sid} className={cx('relative overflow-hidden', dim && 'opacity-70')} style={{ backgroundImage: `radial-gradient(90% 70% at 0% 0%, ${s.color}1f, transparent 65%)` }}>
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-2xl" style={{ background: `${s.color}26` }}>
            {s.emoji}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-[16px] font-bold">{s.name}</h3>
              {s.versions.map((v) => (
                <span key={v} className="rounded bg-white/10 px-1.5 text-[10px] font-bold text-muted">
                  {v}
                </span>
              ))}
            </div>
            <p className="text-[12px] leading-snug text-muted">{s.blurb}</p>
          </div>
          <button type="button" onClick={() => setInfo(sid)} className="-mr-1 -mt-1 p-1.5 text-muted" aria-label={`Infos zu ${s.name}`}>
            <Info size={18} />
          </button>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <Bar value={m} color={s.color} height={7} className="flex-1" />
          <span className="w-10 text-right text-[12px] font-semibold tabular text-muted">{Math.round(m * 100)} %</span>
        </div>
        <div className="mt-4 flex items-start justify-between">
          {([1, 2, 3] as Difficulty[]).map((lv, i) => {
            const open = levelUnlocked(sp.stars, lv);
            return (
              <div key={lv} className="flex flex-1 items-start">
                {i > 0 && <div className={cx('mt-7 h-1 flex-1 rounded-full', open ? 'bg-white/25' : 'bg-white/8')} />}
                <Node
                  label={LEVEL_NAMES[lv]}
                  color={s.color}
                  open={open}
                  onClick={() => (open ? startLevel(sid, lv) : toast(`🔒 ${LEVEL_NAMES[(lv - 1) as Difficulty]}: mindestens 2 Sterne holen, um ${LEVEL_NAMES[lv]} freizuschalten.`))}
                  footer={<Stars value={sp.stars[lv - 1]} size={12} />}
                >
                  {open ? <span className="text-lg font-black">{lv}</span> : <Lock size={18} />}
                </Node>
              </div>
            );
          })}
          <div className="flex flex-1 items-start">
            <div className={cx('mt-7 h-1 flex-1 rounded-full', bossOpen ? 'bg-gold/50' : 'bg-white/8')} />
            <Node
              label="Boss"
              color="#fbbf24"
              open={bossOpen}
              boss
              onClick={() =>
                bossOpen
                  ? nav.start({ mode: 'boss', section: sid })
                  : toast(`👑 Boss ab ${Math.round(BOSS_UNLOCK * 100)} % Mastery – du hast ${Math.round(m * 100)} %.`)
              }
              footer={
                <span className="text-[10px] font-bold text-gold">
                  {sp.bossWins > 0 ? `besiegt${sp.bossWins > 1 ? ` ×${sp.bossWins}` : ''}` : sp.bossBest >= 0 ? `best ${Math.round(sp.bossBest * 100)} %` : `${s.boss.questions}F/${s.boss.minutes}Min`}
                </span>
              }
            >
              {bossOpen ? <Crown size={22} className={sp.bossWins > 0 ? 'fill-gold text-gold' : 'text-gold'} /> : <Lock size={18} />}
            </Node>
          </div>
        </div>
      </Card>
    );
  };

  return (
    <div className="no-scrollbar flex-1 overflow-y-auto px-4 pt-safe pb-6">
      <ScreenHeader
        title="Skill-Map"
        subtitle="Sterne schalten Level frei, Mastery den Boss"
        right={
          <span className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-surface-2 px-3 py-1.5 text-sm font-bold text-gold tabular">
            ★ {totalStarsOf(d)}
          </span>
        }
      />
      <SectionTitle>Aufwärmen</SectionTitle>
      {renderSection('sprint')}
      <SectionTitle>{d.settings.version === 'AB' ? 'Alle Testsektionen' : `Deine Testversion ${d.settings.version}`}</SectionTitle>
      <div className="space-y-3">{mine.map((sid) => renderSection(sid))}</div>

      <SectionTitle>Endgegner</SectionTitle>
      <div className="space-y-3">
        {(['A', 'B'] as TestVersion[]).map((v) => {
          const sim = SIMULATIONS[v];
          const runs = d.sims.filter((x) => x.version === v);
          const best = runs.reduce((mx, x) => Math.max(mx, x.n ? x.c / x.n : 0), -1);
          return (
            <Card key={v} onClick={() => nav.start({ mode: 'sim', version: v })} className="flex items-center gap-3 border-brand/30 bg-gradient-to-r from-violet-500/10 to-orange-500/10">
              <span className="text-3xl">🎓</span>
              <span className="flex-1">
                <span className="block font-bold">Simulation {sim.name}</span>
                <span className="block text-[13px] text-muted">{sim.blurb}</span>
                {best >= 0 && (
                  <span className="mt-0.5 block text-[12px] font-semibold text-gold">
                    Bestes Ergebnis {Math.round(best * 100)} % · {runs.length}× gespielt
                  </span>
                )}
              </span>
              <ChevronRight className="text-muted" />
            </Card>
          );
        })}
      </div>

      {others.length > 0 && (
        <>
          <SectionTitle>Andere Testversion</SectionTitle>
          <div className="space-y-3">{others.map((sid) => renderSection(sid, true))}</div>
        </>
      )}

      <Sheet open={info !== null} onClose={() => setInfo(null)} title={info ? `${SECTIONS[info].emoji} ${SECTIONS[info].name}` : ''}>
        {info && (
          <div className="space-y-3 text-[15px]">
            <p className="text-muted">{SECTIONS[info].blurb}</p>
            {info !== 'sprint' && (
              <p className="rounded-xl bg-surface-2 p-3">
                📋 Im echten Test: <b>{SECTIONS[info].boss.questions} Fragen in {SECTIONS[info].boss.minutes} Minuten</b> (≈ {Math.round((SECTIONS[info].boss.minutes * 60) / SECTIONS[info].boss.questions)} Sek. pro Frage), Version {SECTIONS[info].versions.join(' & ')}.
              </p>
            )}
            <p className="rounded-xl bg-surface-2 p-3">💡 {SECTIONS[info].strategy}</p>
            <p className="text-[13px] text-dim">Level: Basics → Profi → Experte (je ≥ 2 Sterne zum Freischalten). Boss: echte Testbedingungen, ab 60 % Mastery, Sieg ab 70 % richtig.</p>
          </div>
        )}
      </Sheet>
    </div>
  );
}

function Node(props: { children: ReactNode; label: string; color: string; open: boolean; onClick: () => void; footer?: ReactNode; boss?: boolean }) {
  return (
    <div className="flex w-16 shrink-0 flex-col items-center">
      <motion.button
        type="button"
        whileTap={{ scale: 0.9 }}
        onClick={props.onClick}
        className={cx('flex h-14 w-14 items-center justify-center rounded-full border-2 transition-colors', props.open ? 'text-white' : 'border-white/10 bg-white/5 text-dim')}
        style={props.open ? { borderColor: props.color, background: `${props.color}${props.boss ? '22' : '33'}`, boxShadow: `0 0 18px ${props.color}33` } : undefined}
        aria-label={props.label}
      >
        {props.children}
      </motion.button>
      <span className={cx('mt-1 text-[11px] font-semibold', props.open ? 'text-ink' : 'text-dim')}>{props.label}</span>
      <span className="mt-0.5">{props.footer}</span>
    </div>
  );
}
