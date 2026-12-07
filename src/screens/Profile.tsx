/** Profile: level & career ladder, badges, settings, about. */
import { motion } from 'framer-motion';
import { CalendarDays, Trash } from 'lucide-react';
import { useState } from 'react';
import { Bar, Button, Card, Modal, Ring, ScreenHeader, SectionTitle, Segmented, Sheet, Stepper, Toggle, cx, toast } from '../components/ui';
import { BADGES, badgeEarned, type BadgeDef } from '../game/badges';
import { TITLES, levelInfo, nextTitle, titleFor } from '../game/progress';
import { useGame } from '../game/store';
import { dateKey } from '../lib/date';

export function ProfileScreen() {
  const d = useGame();
  const lv = levelInfo(d.xp);
  const title = titleFor(lv.level);
  const nt = nextTitle(lv.level);
  const [badge, setBadge] = useState<BadgeDef | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const earned = BADGES.filter((b) => d.badges[b.id]).length;

  return (
    <div className="no-scrollbar flex-1 overflow-y-auto px-4 pt-safe pb-6">
      <ScreenHeader title="Profil" />

      <Card className="mt-2 flex items-center gap-4" style={{ backgroundImage: 'radial-gradient(120% 100% at 0% 0%, rgba(139,92,246,0.2), transparent 60%)' }}>
        <Ring value={lv.progress} size={76} stroke={7} color="#a78bfa">
          <span className="text-2xl font-black">{lv.level}</span>
        </Ring>
        <div className="min-w-0 flex-1">
          <div className="text-xl font-extrabold leading-tight">{title}</div>
          <div className="text-[13px] text-muted tabular">
            {lv.into} / {lv.need} XP bis Level {lv.level + 1}
          </div>
          <div className="text-[12px] text-dim tabular">{d.xp.toLocaleString('de-DE')} XP insgesamt</div>
          {nt && (
            <div className="mt-1 text-[12px] font-semibold text-violet-300">
              Nächster Titel: {nt.title} (Level {nt.from})
            </div>
          )}
        </div>
      </Card>

      <SectionTitle>Karriereleiter</SectionTitle>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {TITLES.map((t) => {
          const reached = lv.level >= t.from;
          const current = t.title === title;
          return (
            <div
              key={t.title}
              className={cx(
                'shrink-0 rounded-2xl border px-3 py-2 text-center',
                current ? 'border-brand bg-brand/20' : reached ? 'border-line bg-surface' : 'border-line bg-surface/40 opacity-50',
              )}
            >
              <div className="whitespace-nowrap text-[13px] font-bold">{t.title}</div>
              <div className="text-[11px] text-muted">ab Level {t.from}</div>
            </div>
          );
        })}
      </div>

      <SectionTitle right={<span className="text-[12px] font-semibold text-muted tabular">{earned}/{BADGES.length}</span>}>Abzeichen</SectionTitle>
      <div className="grid grid-cols-3 gap-2">
        {BADGES.map((b) => {
          const has = !!d.badges[b.id];
          const [cur, goal] = b.progress(d);
          return (
            <motion.button
              key={b.id}
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => setBadge(b)}
              className={cx('flex flex-col items-center rounded-2xl border p-2.5 text-center', has ? 'border-gold/40 bg-amber-500/10' : 'border-line bg-surface')}
            >
              <span className={cx('text-3xl', !has && 'opacity-30 grayscale')}>{b.icon}</span>
              <span className={cx('mt-1 line-clamp-2 text-[11px] font-semibold leading-tight', !has && 'text-muted')}>{b.name}</span>
              {!has && goal > 1 && <Bar value={cur / goal} height={4} className="mt-1.5" animate={false} />}
            </motion.button>
          );
        })}
      </div>

      <SectionTitle>Einstellungen</SectionTitle>
      <Card className="space-y-4">
        <div>
          <label className="mb-1.5 flex items-center gap-2 text-[14px] font-medium" htmlFor="testdate">
            <CalendarDays size={16} className="text-ice" /> Testtag
          </label>
          <div className="flex gap-2">
            <input
              id="testdate"
              type="date"
              min={dateKey()}
              value={d.settings.testDate ?? ''}
              onChange={(e) => d.updateSettings({ testDate: e.target.value || null })}
              className="h-11 flex-1 rounded-xl border border-line bg-surface-2 px-3 text-ink [color-scheme:dark]"
            />
            {d.settings.testDate && (
              <Button size="md" variant="secondary" onClick={() => d.updateSettings({ testDate: null })}>
                Löschen
              </Button>
            )}
          </div>
        </div>
        <div>
          <div className="mb-1.5 text-[14px] font-medium">Testversion</div>
          <Segmented
            value={d.settings.version}
            onChange={(v) => d.updateSettings({ version: v })}
            options={[
              { value: 'A', label: 'Version A' },
              { value: 'B', label: 'Version B' },
              { value: 'AB', label: 'Beide' },
            ]}
          />
          <p className="mt-1.5 text-[12px] leading-snug text-muted">
            {d.settings.version === 'A'
              ? 'A (Europa): Numerical, Critical Thinking, Working with Data.'
              : d.settings.version === 'B'
                ? 'B: Numerical, Business Judgment, Leadership & People, Problem Solving.'
                : 'Alle sechs Testsektionen – wenn du nicht sicher bist, welche Version kommt.'}{' '}
            Bestimmt „Spielen“, Tages-Challenge und Fokus.
          </p>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[14px] font-medium">Tagesziel</div>
            <div className="text-[12px] text-muted">Runden pro Tag für die Streak</div>
          </div>
          <Stepper value={d.settings.dailyGoal} min={1} max={6} onChange={(v) => d.updateSettings({ dailyGoal: v })} />
        </div>
        <div className="divide-y divide-line">
          <Toggle label="Sound" hint="Dezente Klänge bei Antworten & Level-ups" on={d.settings.sound} onChange={(v) => d.updateSettings({ sound: v })} />
          <Toggle label="Vibration" hint="Haptisches Feedback (wo das Gerät es unterstützt)" on={d.settings.haptics} onChange={(v) => d.updateSettings({ haptics: v })} />
        </div>
      </Card>

      <SectionTitle>Über die App</SectionTitle>
      <Card className="space-y-2 text-[13px] leading-relaxed text-muted">
        <p>
          <b className="text-ink">Partner Track</b> ist ein inoffizielles Übungstool im Stil des Online-Assessments (TestGorilla-Format). Es steht in keiner Verbindung zu Bain & Company oder TestGorilla – alle Aufgaben
          sind eigene Übungsaufgaben.
        </p>
        <p>Rechenaufgaben werden unendlich neu erzeugt, Text-Aufgaben stammen aus einer geprüften Sammlung. Fragen auf Englisch, Erklärungen auf Deutsch – wie im echten Test.</p>
        <p>Dein Fortschritt bleibt nur auf diesem Gerät (kein Login, kein Server). Die App funktioniert offline.</p>
        <Button variant="danger" size="md" full className="mt-2" onClick={() => setConfirmReset(true)}>
          <Trash size={16} /> Fortschritt zurücksetzen
        </Button>
      </Card>

      <Sheet open={badge !== null} onClose={() => setBadge(null)}>
        {badge && (
          <div className="flex flex-col items-center pb-2 text-center">
            <span className={cx('text-7xl', !d.badges[badge.id] && 'opacity-30 grayscale')}>{badge.icon}</span>
            <h2 className="mt-2 text-xl font-bold">{badge.name}</h2>
            <p className="mt-1 text-muted">{badge.desc}</p>
            {d.badges[badge.id] ? (
              <p className="mt-3 text-sm font-semibold text-gold">Erhalten am {new Date(d.badges[badge.id]).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            ) : (
              <div className="mt-4 w-full">
                <Bar value={Math.min(1, badge.progress(d)[0] / badge.progress(d)[1])} />
                <p className="mt-1.5 text-sm text-muted tabular">
                  {Math.min(badge.progress(d)[0], badge.progress(d)[1])} / {badge.progress(d)[1]}
                  {badgeEarned(badge, d) ? ' – wird nach der nächsten Runde vergeben' : ''}
                </p>
              </div>
            )}
          </div>
        )}
      </Sheet>

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)}>
        <div className="mb-2 text-4xl">⚠️</div>
        <h2 className="text-xl font-bold">Alles zurücksetzen?</h2>
        <p className="mt-2 text-sm text-muted">XP, Level, Streak, Sterne, Abzeichen und Statistik werden gelöscht. Einstellungen bleiben. Das lässt sich nicht rückgängig machen.</p>
        <div className="mt-5 flex flex-col gap-2">
          <Button full variant="secondary" onClick={() => setConfirmReset(false)}>
            Abbrechen
          </Button>
          <Button
            full
            variant="danger"
            onClick={() => {
              d.resetProgress();
              setConfirmReset(false);
              toast('Fortschritt zurückgesetzt – auf ein Neues!');
            }}
          >
            Ja, zurücksetzen
          </Button>
        </div>
      </Modal>
    </div>
  );
}
