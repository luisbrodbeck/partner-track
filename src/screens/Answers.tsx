/** Review of all answers of a run (essential after boss rounds and simulations – no feedback during those). */
import { ChevronLeft, Lightbulb } from 'lucide-react';
import { useState } from 'react';
import { MultiList, OptionList, QuestionBody, correctText, responseText } from '../components/Question';
import { Segmented, cx } from '../components/ui';
import type { Run, RunProgress } from '../game/model';
import { SECTIONS } from '../questions/sections';
import { tagLabel } from '../questions/tags';
import { nb } from '../lib/format';

export function AnswersScreen({ run, prog, onBack }: { run: Run; prog: RunProgress; onBack: () => void }) {
  const back = onBack;
  const [filter, setFilter] = useState<'wrong' | 'all'>('wrong');
  const list = prog.answers
    .map((a, i) => ({ a, i, item: run.parts[a.part].items[a.index] }))
    .filter((x) => filter === 'all' || !x.a.correct);
  return (
    <div className="fixed inset-0 z-40 mx-auto flex max-w-[480px] flex-col bg-bg pt-safe">
      <div className="flex items-center gap-3 px-4 pb-3">
        <button type="button" onClick={back} className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2" aria-label="Zurück">
          <ChevronLeft size={22} />
        </button>
        <h1 className="flex-1 text-lg font-bold">Antworten</h1>
      </div>
      <div className="px-4 pb-3">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'wrong', label: `Fehler (${prog.answers.filter((a) => !a.correct).length})` },
            { value: 'all', label: `Alle (${prog.answers.length})` },
          ]}
        />
      </div>
      <div className="no-scrollbar flex-1 space-y-3 overflow-y-auto px-4 pb-safe">
        {list.length === 0 && <p className="py-16 text-center text-muted">Keine Fehler – alles richtig! 🎉</p>}
        {list.map(({ a, i, item }) => {
          const q = item.q;
          const s = SECTIONS[q.section];
          return (
            <div key={i} className={cx('rounded-2xl border bg-surface p-4', a.correct ? 'border-good/30' : 'border-bad/30')}>
              <div className="mb-2 flex items-center justify-between text-[12px] font-semibold">
                <span style={{ color: s.color }}>
                  {s.emoji} {s.short} · Frage {i + 1}
                </span>
                <span className={a.correct ? 'text-good' : 'text-bad'}>
                  {a.correct ? '✓ richtig' : a.response ? '✗ falsch' : '⏱ nicht beantwortet'}
                  {a.response && <span className="ml-1 text-dim">· {Math.round(a.ms / 1000)} s</span>}
                </span>
              </div>
              <QuestionBody q={q} compact />
              <div className="mt-3">
                {q.type === 'single' && <OptionList q={q} chosen={a.response?.kind === 'single' ? a.response.index : null} reveal />}
                {q.type === 'multi' && <MultiList q={q} picked={a.response?.kind === 'multi' ? a.response.indices : []} reveal />}
                {q.type === 'numeric' && (
                  <div className="space-y-1 rounded-xl bg-surface-2 p-3 text-[14px]">
                    <div>
                      Deine Antwort: <b className={a.correct ? 'text-green-300' : 'text-rose-300'}>{responseText(q, a.response)}</b>
                    </div>
                    {!a.correct && (
                      <div>
                        Richtig: <b className="text-green-300">{correctText(q)}</b>
                      </div>
                    )}
                  </div>
                )}
              </div>
              {!a.correct && a.tag && <p className="mt-3 text-[12px] font-semibold text-rose-300">Fehlerart: {tagLabel(a.tag)}</p>}
              <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-ink/90">{nb(q.explanation)}</p>
              <p className="mt-2 flex gap-2 rounded-xl bg-amber-500/10 p-2.5 text-[13px] leading-snug text-amber-200">
                <Lightbulb size={16} className="mt-0.5 shrink-0" />
                <span>{nb(q.trap.replace(/^Falle:\s*/, ''))}</span>
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
