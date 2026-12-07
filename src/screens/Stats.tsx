/** Statistics: totals, last 7 days, accuracy & tempo per section, most common error types, simulations. */
import { motion } from 'framer-motion';
import { Card, ScreenHeader, SectionTitle, cx } from '../components/ui';
import type { TagCount } from '../game/model';
import { SPEED_LIMIT_MS } from '../game/progress';
import { topTags } from '../game/run';
import { sectionMastery } from '../game/select';
import { useGame } from '../game/store';
import { dateKey, lastNDays, weekdayShort } from '../lib/date';
import { SECTIONS, SECTION_ORDER, SIMULATIONS } from '../questions/sections';
import { tagLabel } from '../questions/tags';

export function StatsScreen() {
  const d = useGame();
  const today = dateKey();
  const days = lastNDays(7, today).map((k) => ({ k, s: d.days[k] ?? { rounds: 0, xp: 0, n: 0, c: 0, ms: 0 } }));
  const maxN = Math.max(5, ...days.map((x) => x.s.n));
  const totals = SECTION_ORDER.reduce(
    (a, s) => {
      const p = d.sections[s];
      return { n: a.n + p.n, c: a.c + p.c, timed: a.timed + (s === 'sprint' ? 0 : p.timed), ms: a.ms + (s === 'sprint' ? 0 : p.ms) };
    },
    { n: 0, c: 0, timed: 0, ms: 0 },
  );
  const allTags: TagCount = {};
  for (const s of SECTION_ORDER) for (const [t, c] of Object.entries(d.sections[s].tags)) allTags[t as keyof TagCount] = (allTags[t as keyof TagCount] ?? 0) + (c ?? 0);
  const tags = topTags(allTags, 6);
  const tagMax = tags[0]?.count ?? 1;
  const week = days.reduce((a, x) => ({ n: a.n + x.s.n, c: a.c + x.s.c, r: a.r + x.s.rounds, xp: a.xp + x.s.xp }), { n: 0, c: 0, r: 0, xp: 0 });

  return (
    <div className="no-scrollbar flex-1 overflow-y-auto px-4 pt-safe pb-6">
      <ScreenHeader title="Statistik" subtitle="Wo du stehst – und wo die Punkte liegen" />

      <div className="mt-2 grid grid-cols-2 gap-2">
        <Tile label="Fragen beantwortet" value={totals.n.toLocaleString('de-DE')} />
        <Tile label="Trefferquote" value={totals.n ? `${Math.round((totals.c / totals.n) * 100)} %` : '–'} />
        <Tile label="Ø Zeit pro Frage" value={totals.timed ? `${Math.round(totals.ms / totals.timed / 1000)} s` : '–'} hint="ohne Sprint · Ziel ≤ 45 s" />
        <Tile label="Beste Combo" value={`🔥 ${d.bestCombo}`} />
      </div>

      <SectionTitle right={<span className="text-[12px] text-muted tabular">{week.r} {week.r === 1 ? 'Runde' : 'Runden'} · {week.xp} XP</span>}>Letzte 7 Tage</SectionTitle>
      <Card>
        <div className="flex h-36 items-end justify-between gap-2">
          {days.map(({ k, s }, i) => {
            const h = (s.n / maxN) * 100;
            const acc = s.n ? s.c / s.n : 0;
            return (
              <div key={k} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                {s.n > 0 && <span className="text-[10px] font-semibold text-muted tabular">{Math.round(acc * 100)}%</span>}
                <div className="relative w-full max-w-9 overflow-hidden rounded-lg bg-white/5" style={{ height: `${Math.max(h, 3)}%` }}>
                  <motion.div
                    className="absolute inset-x-0 bottom-0 rounded-lg grad-brand"
                    initial={{ height: 0 }}
                    animate={{ height: s.n ? '100%' : '0%' }}
                    transition={{ delay: i * 0.05, duration: 0.5 }}
                  />
                  {s.n > 0 && <div className="absolute inset-x-0 top-0 bg-black/35" style={{ height: `${(1 - acc) * 100}%` }} />}
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-1.5 flex justify-between gap-2">
          {days.map(({ k, s }) => (
            <div key={k} className="flex-1 text-center">
              <div className={cx('text-[11px] font-semibold', k === today ? 'text-ink' : 'text-muted')}>{weekdayShort(k)}</div>
              <div className="text-[10px] text-dim tabular">{s.n ? `${s.n} F` : '–'}</div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-dim">Balkenhöhe = beantwortete Fragen, heller Teil = richtig.</p>
      </Card>

      <SectionTitle>Pro Sektion</SectionTitle>
      <Card className="space-y-4">
        {SECTION_ORDER.map((sid) => {
          const s = SECTIONS[sid];
          const p = d.sections[sid];
          const acc = p.n ? p.c / p.n : 0;
          const avg = p.timed ? p.ms / p.timed : 0;
          const tempoCls = !p.timed ? 'text-dim' : avg <= SPEED_LIMIT_MS ? 'text-good' : avg <= 60_000 ? 'text-amber-300' : 'text-bad';
          return (
            <div key={sid}>
              <div className="flex items-center justify-between text-[14px]">
                <span className="font-semibold">
                  {s.emoji} {s.short}
                </span>
                <span className="text-[12px] text-muted tabular">
                  {p.n} Fragen · Mastery {Math.round(sectionMastery(d, sid) * 100)} %
                </span>
              </div>
              <div className="mt-1.5 grid grid-cols-[64px_1fr_44px] items-center gap-2 text-[12px]">
                <span className="text-muted">Treffer</span>
                <div className="h-2 overflow-hidden rounded-full bg-white/8">
                  <motion.div className="h-full rounded-full" style={{ background: s.color }} initial={{ width: 0 }} animate={{ width: `${acc * 100}%` }} transition={{ duration: 0.6 }} />
                </div>
                <span className="text-right font-semibold tabular">{p.n ? `${Math.round(acc * 100)}%` : '–'}</span>
                <span className="text-muted">Tempo</span>
                <div className="relative h-2 overflow-hidden rounded-full bg-white/8">
                  <motion.div
                    className={cx('h-full rounded-full', avg <= SPEED_LIMIT_MS ? 'bg-good' : avg <= 60_000 ? 'bg-amber-400' : 'bg-bad')}
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(1, avg / 90_000) * 100}%` }}
                    transition={{ duration: 0.6 }}
                  />
                  <span className="absolute inset-y-0 w-0.5 bg-white/50" style={{ left: '50%' }} />
                </div>
                <span className={cx('text-right font-semibold tabular', tempoCls)}>{p.timed ? `${Math.round(avg / 1000)}s` : '–'}</span>
              </div>
            </div>
          );
        })}
        <p className="text-[11px] text-dim">Tempo-Balken: Strich = 45 Sekunden (Zielzeit im Test).</p>
      </Card>

      <SectionTitle>Häufigste Fehlerarten</SectionTitle>
      <Card>
        {tags.length === 0 ? (
          <p className="text-sm text-muted">Noch keine Fehler erfasst. Spiel ein paar Runden – hier siehst du dann deine typischen Fallen.</p>
        ) : (
          <div className="space-y-2.5">
            {tags.map((t) => (
              <div key={t.tag}>
                <div className="flex justify-between gap-3 text-[13px]">
                  <span>{tagLabel(t.tag)}</span>
                  <span className="font-semibold text-muted tabular">{t.count}×</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/8">
                  <div className="h-full rounded-full bg-rose-400/80" style={{ width: `${(t.count / tagMax) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <SectionTitle>Simulationen</SectionTitle>
      <Card>
        {d.sims.length === 0 ? (
          <p className="text-sm text-muted">Noch keine Simulation gespielt. Sie ist der Endgegner – plane 35–40 ruhige Minuten ein.</p>
        ) : (
          <div className="space-y-3">
            {[...d.sims].reverse().slice(0, 6).map((sim) => (
              <div key={sim.at} className="border-b border-line pb-3 last:border-0 last:pb-0">
                <div className="flex justify-between text-[14px]">
                  <span className="font-semibold">{SIMULATIONS[sim.version].name}</span>
                  <span className="font-bold tabular">{sim.n ? Math.round((sim.c / sim.n) * 100) : 0} %</span>
                </div>
                <div className="text-[12px] text-muted">
                  {new Date(sim.at).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })} ·{' '}
                  {sim.parts.map((p) => `${SECTIONS[p.section].short} ${p.n ? Math.round((p.c / p.n) * 100) : 0}%`).join(' · ')}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-3.5">
      <div className="text-2xl font-black tabular">{value}</div>
      <div className="text-[12px] font-medium text-muted">{label}</div>
      {hint && <div className="text-[10px] text-dim">{hint}</div>}
    </div>
  );
}
